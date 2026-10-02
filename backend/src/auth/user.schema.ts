import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;
export type UserRole = 'customer' | 'admin';

@Schema({ _id: false })
export class SavedAddress {
  @Prop({ required: true }) id!: string;
  @Prop({ required: true, maxlength: 30 }) label!: string;
  @Prop({ required: true, maxlength: 80 }) customerName!: string;
  @Prop({ required: true, maxlength: 20 }) phone!: string;
  @Prop({ required: true, maxlength: 50 }) governorate!: string;
  @Prop({ required: true, maxlength: 60 }) city!: string;
  @Prop({ required: true, maxlength: 240 }) address!: string;
}

@Schema({ timestamps: true })
export class User {
  @Prop({ type: [SavedAddress], default: [] }) addresses!: SavedAddress[];
  @Prop({ type: String, default: null }) defaultAddressId!: string | null;
  @Prop({ default: 0 }) tokenVersion!: number;
  @Prop({ type: Date, default: null })
  emailVerifiedAt!: Date | null;
  @Prop({ required: true, trim: true, maxlength: 80 })
  name!: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email!: string;

  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({ type: String, enum: ['customer', 'admin'], default: 'customer' })
  role!: UserRole;
}

export const UserSchema = SchemaFactory.createForClass(User);
