import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsMongoId,
  IsString,
  IsDefined,
  IsUUID,
  MinLength,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderLineDto {
  @IsMongoId()
  productId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(12)
  size!: string;

  @IsInt()
  @Min(1)
  @Max(10)
  quantity!: number;
}

export class ShippingAddressDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(80)
  customerName!: string;

  @IsString()
  @Matches(/^\+?[0-9][0-9 ()-]{6,18}[0-9]$/)
  @MaxLength(20)
  phone!: string;

  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(50)
  governorate!: string;

  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(60)
  city!: string;

  @IsString()
  @Matches(/\S/)
  @MinLength(8)
  @MaxLength(240)
  address!: string;
}

export class CreateDemoOrderDto {
  @IsUUID()
  requestId!: string;

  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  items!: OrderLineDto[];

  @IsDefined()
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress!: ShippingAddressDto;

  @IsIn(['success', 'declined', 'cash_on_delivery'])
  paymentResult!: 'success' | 'declined' | 'cash_on_delivery';
}

export class UpdateOrderStatusDto {
  @IsIn(['processing', 'shipped', 'delivered', 'cancelled'])
  status!: 'processing' | 'shipped' | 'delivered' | 'cancelled';
}
