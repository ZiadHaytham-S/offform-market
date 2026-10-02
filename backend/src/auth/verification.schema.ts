import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
export type VerificationDocument = HydratedDocument<EmailVerification>;
@Schema({ timestamps: true })
export class EmailVerification {
  @Prop({ required: true, unique: true, index: true }) email!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ required: true, select: false }) passwordHash!: string;
  @Prop({ required: true, select: false }) codeHash!: string;
  @Prop({ required: true }) expiresAt!: Date;
  @Prop({ required: true }) nextSendAt!: Date;
  @Prop({ default: 0 }) attempts!: number;
  @Prop({ default: 1 }) sentCount!: number;
  @Prop({ default: false }) delivered!: boolean;
  @Prop({ type: Date, default: null }) consumedAt!: Date | null;
  @Prop({ required: true }) purgeAt!: Date;
}
export const VerificationSchema =
  SchemaFactory.createForClass(EmailVerification);
VerificationSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
