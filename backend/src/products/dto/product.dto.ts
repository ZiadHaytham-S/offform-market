import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { CATEGORIES } from '../catalog.js';
import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsBoolean,
  Matches,
  MinLength,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ProductVariantDto {
  @IsString()
  @Matches(/^[A-Z0-9-]+$/)
  @MaxLength(12)
  size!: string;

  @IsInt()
  @Min(0)
  @Max(10000)
  stock!: number;
}

export class CreateProductDto {
  @IsOptional() @IsIn(CATEGORIES) category?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) subcategory?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) brand?: string;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(120)
  nameAr!: string;

  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(140)
  slug!: string;

  @IsIn(['women', 'men', 'unisex'])
  department!: 'women' | 'men' | 'unisex';

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10000000)
  price!: number;

  @IsString()
  @Matches(
    /^https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9-]+(?:\?[^\s#]*)?$/,
  )
  @MaxLength(500)
  image!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(
    /^https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9-]+(?:\?[^\s#]*)?$/,
    { each: true },
  )
  @MaxLength(500, { each: true })
  images?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionAr?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique((variant: ProductVariantDto) => variant.size)
  @ValidateNested({ each: true })
  @Type(() => ProductVariantDto)
  variants!: ProductVariantDto[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}
