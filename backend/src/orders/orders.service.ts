import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Connection, Model } from 'mongoose';
import { createHash } from 'node:crypto';
import { Product, ProductDocument } from '../products/product.schema.js';
import { CreateDemoOrderDto, UpdateOrderStatusDto } from './dto/order.dto.js';
import { Order, OrderDocument } from './order.schema.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<OrderDocument>,
    @InjectModel(Product.name)
    private readonly products: Model<ProductDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly config: ConfigService,
  ) {}

  async checkout(userId: string, input: CreateDemoOrderDto, stripe = false) {
    const mode = this.config.get<string>('CHECKOUT_MODE', 'catalog');
    if (mode === 'catalog')
      throw new ForbiddenException(
        'Ordering is not available yet. You can save products and return later.',
      );
    if (
      !['demo', 'portfolio'].includes(mode) &&
      input.paymentResult !== 'cash_on_delivery'
    )
      throw new BadRequestException(
        'Only cash on delivery is currently available.',
      );
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify({
          items: input.items,
          shippingAddress: input.shippingAddress,
          paymentResult: stripe ? 'stripe_card' : input.paymentResult,
        }),
      )
      .digest('hex');
    const checkReplay = (order: OrderDocument) => {
      if (order.requestHash !== requestHash)
        throw new ConflictException(
          'This checkout reference has already been used for another request.',
        );
      order.set('requestHash', undefined);
      return order;
    };
    const previous = await this.orders
      .findOne({ userId, requestId: input.requestId })
      .select('+requestHash')
      .exec();
    if (previous) return checkReplay(previous);
    const lineKeys = input.items.map(
      (item) => `${item.productId}:${item.size}`,
    );
    if (new Set(lineKeys).size !== lineKeys.length)
      throw new BadRequestException(
        'Combine duplicate product sizes into one order line.',
      );
    const session = await this.connection.startSession();
    let createdOrder: OrderDocument | undefined;

    try {
      await session.withTransaction(async () => {
        const replay = await this.orders
          .findOne({ userId, requestId: input.requestId })
          .select('+requestHash')
          .session(session)
          .exec();
        if (replay) {
          createdOrder = checkReplay(replay);
          return;
        }
        const ids = [...new Set(input.items.map((item) => item.productId))];
        const catalog = await this.products
          .find({ _id: { $in: ids }, active: true })
          .session(session)
          .exec();
        if (catalog.length !== ids.length)
          throw new NotFoundException('One or more products are unavailable.');
        const byId = new Map(
          catalog.map((product) => [product._id.toString(), product]),
        );
        const orderItems = input.items.map((line) => {
          const product = byId.get(line.productId);
          if (!product) throw new NotFoundException('Product not found.');
          const variant = product.variants.find(
            (item) => item.size === line.size,
          );
          if (!variant || variant.stock < line.quantity)
            throw new BadRequestException(
              `${product.name} is not available in size ${line.size}.`,
            );
          return {
            productId: new Types.ObjectId(line.productId),
            name: product.name,
            size: line.size,
            quantity: line.quantity,
            unitPrice: product.price,
          };
        });

        const subtotal =
          orderItems.reduce(
            (sum, item) =>
              sum + Math.round(item.unitPrice * 100) * item.quantity,
            0,
          ) / 100;
        const shippingFee = subtotal >= 3500 ? 0 : 90;
        const paymentMethod = stripe ? 'stripe_card' :
          input.paymentResult === 'cash_on_delivery'
            ? 'cash_on_delivery'
            : 'demo_card';
        const paymentStatus = stripe ? 'pending' :
          input.paymentResult === 'cash_on_delivery'
            ? 'pending'
            : input.paymentResult === 'success'
              ? 'succeeded'
              : 'declined';

        if (!stripe && paymentStatus !== 'declined') {
          for (const item of orderItems) {
            const updated = await this.products.updateOne(
              {
                _id: item.productId,
                variants: {
                  $elemMatch: {
                    size: item.size,
                    stock: { $gte: item.quantity },
                  },
                },
              },
              { $inc: { 'variants.$.stock': -item.quantity } },
              { session },
            );
            if (updated.modifiedCount !== 1)
              throw new BadRequestException(
                'Stock changed during checkout. Please try again.',
              );
          }
        }

        const [order] = await this.orders.create(
          [
            {
              userId: new Types.ObjectId(userId),
              requestId: input.requestId,
              requestHash,
              items: orderItems,
              shippingAddress: input.shippingAddress,
              subtotal,
              shippingFee,
              total: subtotal + shippingFee,
              paymentMethod,
              paymentStatus,
              isTest: stripe || ['demo', 'portfolio', 'stripe_test'].includes(mode),
              stripeExpiresAt: stripe ? Math.floor(Date.now() / 1000) + 3600 : undefined,
              stockReserved: !stripe && paymentStatus !== 'declined',
              status:
                stripe ? 'awaiting_payment' : paymentStatus === 'declined' ? 'payment_failed' : 'confirmed',
            },
          ],
          { session },
        );
        createdOrder = order;
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        const replay = await this.orders
          .findOne({ userId, requestId: input.requestId })
          .select('+requestHash')
          .exec();
        if (replay) return checkReplay(replay);
      }
      throw error;
    } finally {
      await session.endSession();
    }

    if (!createdOrder)
      throw new BadRequestException('The order could not be created.');
    createdOrder.set('requestHash', undefined);
    return createdOrder;
  }

  checkoutOptions() {
    const mode = this.config.get<string>('CHECKOUT_MODE', 'catalog');
    return {
      mode,
      available: mode !== 'catalog',
      paymentMethods: mode === 'stripe_test'
        ? (this.config.get<string>('STRIPE_SECRET_KEY') && this.config.get<string>('STRIPE_WEBHOOK_SECRET') ? ['cash_on_delivery', 'stripe_card'] : ['cash_on_delivery'])
        : ['demo', 'portfolio'].includes(mode)
        ? ['cash_on_delivery', 'success', 'declined']
        : mode === 'cod'
          ? ['cash_on_delivery']
          : [],
    };
  }

  listForCustomer(userId: string) {
    return this.orders.find({ userId }).sort({ createdAt: -1 }).lean().exec();
  }

  listForAdmin() {
    return this.orders
      .find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }

  async updateStatus(id: string, input: UpdateOrderStatusDto) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const order = await this.orders.findById(id).session(session).exec();
        if (!order) throw new NotFoundException('Order not found.');
        if (order.status === input.status) return order;
        const transitions: Record<string, string[]> = {
          confirmed: ['processing', 'cancelled'],
          processing: ['shipped', 'cancelled'],
          shipped: ['delivered'],
          delivered: [],
          cancelled: [],
          payment_failed: [],
        };
        if (!transitions[order.status]?.includes(input.status))
          throw new BadRequestException(
            `Cannot change ${order.status} to ${input.status}.`,
          );
        if (input.status === 'cancelled') {
          if (order.paymentMethod === 'stripe_card' && order.paymentStatus === 'succeeded')
            throw new BadRequestException('Paid Stripe orders require a refund workflow before cancellation.');
          for (const item of order.items) {
            const restored = await this.products.updateOne(
              { _id: item.productId, 'variants.size': item.size },
              { $inc: { 'variants.$.stock': item.quantity } },
              { session },
            );
            if (restored.matchedCount !== 1)
              throw new ConflictException(
                'Restore the missing product size before cancelling this order.',
              );
          }
        }
        order.status = input.status;
        if (
          input.status === 'delivered' &&
          order.paymentMethod === 'cash_on_delivery'
        )
          order.paymentStatus = 'succeeded';
        return order.save({ session });
      });
    } finally {
      await session.endSession();
    }
  }
}
