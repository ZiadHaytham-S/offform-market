import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ShippingAddressDto } from '../../orders/dto/order.dto.js';

export class UpdateProfileDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}

export class SavedAddressDto extends ShippingAddressDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(30)
  label!: string;
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  currentPassword!: string;
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword!: string;
}
