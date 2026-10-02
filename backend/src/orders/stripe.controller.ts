import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { MongoIdPipe } from '../common/mongo-id.pipe.js';
import { StripeCheckoutDto } from './stripe-checkout.dto.js';
import { StripeService } from './stripe.service.js';

interface CustomerRequest extends Request { user: { userId: string }; }
@Controller('payments/stripe')
export class StripeController {
  constructor(private readonly stripe: StripeService) {}
  @Post('checkout') @UseGuards(JwtAuthGuard)
  checkout(@Req() req: CustomerRequest, @Body() input: StripeCheckoutDto) { return this.stripe.start(req.user.userId, input); }
  @Get('orders/:id') @UseGuards(JwtAuthGuard)
  status(@Req() req: CustomerRequest, @Param('id', MongoIdPipe) id: string) { return this.stripe.status(req.user.userId, id); }
  @Post('orders/:id/cancel') @UseGuards(JwtAuthGuard)
  cancel(@Req() req: CustomerRequest, @Param('id', MongoIdPipe) id: string) { return this.stripe.status(req.user.userId, id, true); }
  @Post('webhook') @HttpCode(200) @SkipThrottle()
  webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) { return this.stripe.webhook(req.rawBody, signature); }
}
