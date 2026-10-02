import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import Stripe from 'stripe';
import { Order, OrderDocument } from './order.schema.js';
import { Product, ProductDocument } from '../products/product.schema.js';
import { OrdersService } from './orders.service.js';
import { StripeCheckoutDto } from './stripe-checkout.dto.js';

@Injectable()
export class StripeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StripeService.name);
  private timer?: ReturnType<typeof setInterval>;
  private reconciling = false;
  constructor(
    private readonly config: ConfigService,
    private readonly ordersService: OrdersService,
    @InjectModel(Order.name) private readonly orders: Model<OrderDocument>,
    @InjectModel(Product.name) private readonly products: Model<ProductDocument>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private client() {
    const key = this.config.get<string>('STRIPE_SECRET_KEY', '');
    if (!key.startsWith('sk_test_')) throw new ServiceUnavailableException('Configure a Stripe Sandbox secret key.');
    return new Stripe(key, { maxNetworkRetries: 2, timeout: 15000 });
  }

  async start(userId: string, input: StripeCheckoutDto) {
    if (this.config.get('CHECKOUT_MODE') !== 'stripe_test' || !this.config.get('STRIPE_WEBHOOK_SECRET'))
      throw new ServiceUnavailableException('Stripe Sandbox is not configured yet.');
    const stripe = this.client();
    const order = await this.ordersService.checkout(userId, { ...input, paymentResult: 'cash_on_delivery' }, true);
    if (order.status !== 'awaiting_payment') throw new BadRequestException('This checkout is already finished. Start a new order.');
    const origin = new URL(this.config.get<string>('FRONTEND_URL', 'http://localhost:3000')).origin;
    let checkout: Stripe.Checkout.Session;
    try {
      checkout = order.stripeSessionId
        ? await stripe.checkout.sessions.retrieve(order.stripeSessionId)
        : await stripe.checkout.sessions.create({
          mode: 'payment', allowed_payment_method_types: ['card'],
          adaptive_pricing: { enabled: false },
          client_reference_id: order.id,
          metadata: { orderId: order.id },
          expires_at: order.stripeExpiresAt,
          success_url: `${origin}/checkout/stripe?order=${order.id}`,
          cancel_url: `${origin}/checkout/stripe?order=${order.id}&cancelled=1`,
          line_items: [
            ...order.items.map(item => ({ quantity: item.quantity, price_data: {
              currency: 'egp', unit_amount: Math.round(item.unitPrice * 100),
              product_data: { name: `${item.name} / ${item.size}` },
            } })),
            ...(order.shippingFee ? [{ quantity: 1, price_data: { currency: 'egp', unit_amount: Math.round(order.shippingFee * 100), product_data: { name: 'Delivery' } } }] : []),
          ],
        }, { idempotencyKey: `checkout-${order.id}` });
    } catch {
      // No stock has been reserved before a session is persisted. An uncertain
      // network result can safely be retried with the same idempotency key.
      throw new ServiceUnavailableException('Could not open Stripe. Retry this checkout.');
    }
    await this.orders.updateOne({ _id: order._id, status: 'awaiting_payment' }, { $set: { stripeSessionId: checkout.id } });
    if (checkout.status !== 'open' || !checkout.url) {
      await this.applySession(checkout);
      throw new BadRequestException('This payment session has finished. Check your orders or start a new checkout.');
    }
    const transaction = await this.connection.startSession();
    try {
      await transaction.withTransaction(async () => {
        const current = await this.orders.findById(order._id).session(transaction).exec();
        if (!current || current.status !== 'awaiting_payment') throw new BadRequestException('Checkout is no longer open.');
        if (current.stockReserved) return;
        for (const item of current.items) {
          const updated = await this.products.updateOne({ _id: item.productId, active: true, variants: { $elemMatch: { size: item.size, stock: { $gte: item.quantity } } } },
            { $inc: { 'variants.$.stock': -item.quantity } }, { session: transaction });
          if (updated.modifiedCount !== 1) throw new BadRequestException('Stock changed. Please update your bag.');
        }
        current.stockReserved = true;
        await current.save({ session: transaction });
      });
    } finally { await transaction.endSession(); }
    return { url: checkout.url, orderId: order.id };
  }

  async webhook(raw: Buffer | undefined, signature: string | undefined) {
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!raw || !signature || !secret) throw new BadRequestException('Missing webhook signature or configuration.');
    let event: Stripe.Event;
    try { event = this.client().webhooks.constructEvent(raw, signature, secret); }
    catch { throw new BadRequestException('Invalid webhook signature.'); }
    if (event.livemode) throw new BadRequestException('Only Sandbox events are supported.');
    if (['checkout.session.completed', 'checkout.session.expired', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed'].includes(event.type)) {
      const payload = event.data.object as Stripe.Checkout.Session;
      // Retrieve current state to tolerate delayed or out-of-order deliveries.
      await this.applySession(await this.client().checkout.sessions.retrieve(payload.id));
    }
    return { received: true };
  }

  async applySession(checkout: Stripe.Checkout.Session) {
    if (checkout.livemode || checkout.mode !== 'payment') throw new BadRequestException('Invalid payment mode.');
    const transaction = await this.connection.startSession();
    try {
      await transaction.withTransaction(async () => {
        const order = await this.orders.findOne({ stripeSessionId: checkout.id, paymentMethod: 'stripe_card' }).session(transaction).exec();
        if (!order) return; // A different application may share the Stripe account.
        if (checkout.client_reference_id !== order.id || checkout.metadata?.orderId !== order.id || checkout.currency !== 'egp' || checkout.amount_total !== Math.round(order.total * 100))
          throw new BadRequestException('Payment does not match the order.');
        if (order.status !== 'awaiting_payment') return;
        if (checkout.payment_status === 'paid') {
          if (!order.stockReserved) throw new BadRequestException('Order stock has not been reserved.');
          order.paymentStatus = 'succeeded'; order.status = 'confirmed';
        } else if (checkout.status === 'expired') {
          if (order.stockReserved) {
            for (const item of order.items) {
              const restored = await this.products.updateOne({ _id: item.productId, 'variants.size': item.size }, { $inc: { 'variants.$.stock': item.quantity } }, { session: transaction });
              if (restored.matchedCount !== 1) throw new BadRequestException('Cannot restore a missing product variant.');
            }
          }
          order.stockReserved = false; order.paymentStatus = 'declined'; order.status = 'payment_failed';
        } else return;
        await order.save({ session: transaction });
      });
    } finally { await transaction.endSession(); }
  }

  async status(userId: string, id: string, cancel = false) {
    let order = await this.orders.findOne({ _id: id, userId, paymentMethod: 'stripe_card' }).exec();
    if (!order) throw new NotFoundException('Order not found.');
    if (order.status === 'awaiting_payment' && order.stripeSessionId) {
      const stripe = this.client();
      let checkout = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
      if (cancel && checkout.status === 'open') {
        try { checkout = await stripe.checkout.sessions.expire(checkout.id); }
        catch { checkout = await stripe.checkout.sessions.retrieve(checkout.id); }
      }
      await this.applySession(checkout);
      order = await this.orders.findById(id).exec();
    }
    return order;
  }

  onModuleInit() {
    if (this.config.get('CHECKOUT_MODE') !== 'stripe_test') return;
    this.timer = setInterval(() => { void this.reconcile(); }, 60000);
    this.timer.unref();
    void this.reconcile();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  private async reconcile() {
    if (this.reconciling || !this.config.get('STRIPE_SECRET_KEY')) return;
    this.reconciling = true;
    try {
      const pending = this.orders.find({ status: 'awaiting_payment', stripeSessionId: { $type: 'string' } }).cursor();
      for await (const order of pending) {
        try { await this.applySession(await this.client().checkout.sessions.retrieve(order.stripeSessionId!)); }
        catch { this.logger.warn(`Stripe reconciliation pending for order ${order.id}.`); }
      }
    } catch { this.logger.warn('Stripe reconciliation will retry.'); }
    finally { this.reconciling = false; }
  }
}
