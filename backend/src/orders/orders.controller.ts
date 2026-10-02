import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CreateDemoOrderDto, UpdateOrderStatusDto } from './dto/order.dto.js';
import { OrdersService } from './orders.service.js';
import { MongoIdPipe } from '../common/mongo-id.pipe.js';

interface CustomerRequest extends Request {
  user: { userId: string; email: string; role: string };
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('options')
  options() {
    return this.orders.checkoutOptions();
  }

  @Post(['checkout', 'checkout/demo'])
  @UseGuards(JwtAuthGuard)
  async checkout(
    @Req() request: CustomerRequest,
    @Body() input: CreateDemoOrderDto,
  ) {
    return this.orders.checkout(request.user.userId, input);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  mine(@Req() request: CustomerRequest) {
    return this.orders.listForCustomer(request.user.userId);
  }
}

@Controller('admin/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list() {
    return this.orders.listForAdmin();
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', MongoIdPipe) id: string,
    @Body() input: UpdateOrderStatusDto,
  ) {
    return this.orders.updateStatus(id, input);
  }
}
