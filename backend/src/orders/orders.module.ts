import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { Product, ProductSchema } from '../products/product.schema.js';
import {
  AdminOrdersController,
  OrdersController,
} from './orders.controller.js';
import { Order, OrderSchema } from './order.schema.js';
import { OrdersService } from './orders.service.js';
import { StripeService } from './stripe.service.js';
import { StripeController } from './stripe.controller.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: Product.name, schema: ProductSchema },
    ]),
  ],
  controllers: [OrdersController, AdminOrdersController, StripeController],
  providers: [OrdersService, StripeService],
})
export class OrdersModule {}
