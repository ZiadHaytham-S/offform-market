import { OmitType } from '@nestjs/swagger';
import { CreateDemoOrderDto } from './dto/order.dto.js';

export class StripeCheckoutDto extends OmitType(CreateDemoOrderDto, ['paymentResult'] as const) {}
