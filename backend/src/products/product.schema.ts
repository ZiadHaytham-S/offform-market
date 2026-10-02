import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { CATEGORIES } from './catalog.js';

export type ProductDocument = HydratedDocument<Product>;
export type ProductDepartment = 'women' | 'men' | 'unisex';

@Schema({ timestamps: true })
export class Product {
  @Prop({ enum: CATEGORIES, default: 'fashion', index: true })
  category!: string;
  @Prop({ trim: true, default: 'Essentials', maxlength: 80, index: true })
  subcategory!: string;
  @Prop({ trim: true, default: 'OFFFORM', maxlength: 80, index: true })
  brand!: string;
  @Prop({ default: false }) featured!: boolean;
  @Prop({ required: true, trim: true, maxlength: 120 })
  name!: string;

  @Prop({ required: true, trim: true, maxlength: 120 })
  nameAr!: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  slug!: string;

  @Prop({ required: true, enum: ['women', 'men', 'unisex'], index: true })
  department!: ProductDepartment;

  @Prop({ required: true, min: 0 })
  price!: number;

  @Prop({ required: true, trim: true })
  image!: string;

  @Prop({ type: [String], default: [] })
  images!: string[];

  @Prop({ default: '', maxlength: 1000 })
  description!: string;

  @Prop({ default: '', maxlength: 1000 })
  descriptionAr!: string;

  @Prop({
    type: [{ size: String, stock: { type: Number, min: 0, default: 0 } }],
    default: [],
  })
  variants!: Array<{ size: string; stock: number }>;

  @Prop({ default: true, index: true })
  active!: boolean;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
