import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types, Schema as MongooseSchema } from 'mongoose';

export type OrderDocument = HydratedDocument<Order>;
export type OrderStatus =
  | 'awaiting_payment'
  | 'confirmed'
  | 'payment_failed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

@Schema({ _id: false })
export class OrderItem {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  productId!: Types.ObjectId;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  size!: string;

  @Prop({ required: true, min: 1 })
  quantity!: number;

  @Prop({ required: true, min: 0 })
  unitPrice!: number;
}

@Schema({ _id: false })
export class ShippingAddress {
  @Prop({ required: true })
  customerName!: string;

  @Prop({ required: true })
  phone!: string;

  @Prop({ required: true })
  governorate!: string;

  @Prop({ required: true })
  city!: string;

  @Prop({ required: true })
  address!: string;
}

@Schema({ timestamps: true })
export class Order {
  @Prop()
  stripeSessionId?: string;

  @Prop()
  stripeExpiresAt?: number;

  @Prop({ default: false })
  stockReserved!: boolean;

  @Prop({ default: false })
  isTest!: boolean;

  @Prop()
  requestId?: string;

  @Prop({ select: false })
  requestHash?: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId!: Types.ObjectId;

  @Prop({ type: [OrderItem], required: true })
  items!: OrderItem[];

  @Prop({ type: ShippingAddress, required: true })
  shippingAddress!: ShippingAddress;

  @Prop({ required: true, min: 0 })
  subtotal!: number;

  @Prop({ required: true, min: 0, default: 0 })
  shippingFee!: number;

  @Prop({ required: true, min: 0 })
  total!: number;

  @Prop({
    type: String,
    enum: ['demo_card', 'cash_on_delivery', 'stripe_card'],
    required: true,
  })
  paymentMethod!: 'demo_card' | 'cash_on_delivery' | 'stripe_card';

  @Prop({
    type: String,
    enum: ['succeeded', 'declined', 'pending'],
    required: true,
  })
  paymentStatus!: 'succeeded' | 'declined' | 'pending';

  @Prop({
    type: String,
    enum: [
      'awaiting_payment',
      'confirmed',
      'payment_failed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
    ],
    default: 'confirmed',
    index: true,
  })
  status!: OrderStatus;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index(
  { userId: 1, requestId: 1 },
  { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } },
);
