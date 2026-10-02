import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User, UserDocument } from './user.schema.js';
import {
  ChangePasswordDto,
  SavedAddressDto,
  UpdateProfileDto,
} from './dto/account.dto.js';

@Injectable()
export class AccountService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private safe(user: UserDocument) {
    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
      addresses: user.addresses || [],
      defaultAddressId: user.defaultAddressId || null,
    };
  }
  async profile(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('Account not found.');
    return this.safe(user);
  }
  async updateProfile(id: string, input: UpdateProfileDto) {
    const user = await this.users.findByIdAndUpdate(
      id,
      { $set: { name: input.name.trim() } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!user) throw new NotFoundException('Account not found.');
    return this.safe(user);
  }
  async address(
    id: string,
    operation: 'create' | 'update' | 'delete' | 'default',
    addressId?: string,
    input?: SavedAddressDto,
  ) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const user = await this.users.findById(id).session(session);
        if (!user) throw new NotFoundException('Account not found.');
        const addresses = user.addresses || [];
        const index = addresses.findIndex((a) => a.id === addressId);
        if (operation !== 'create' && index < 0)
          throw new NotFoundException('Address not found.');
        if (operation === 'create' || operation === 'update') {
          if (!input) throw new BadRequestException('Address is required.');
          if (operation === 'create' && addresses.length >= 10)
            throw new BadRequestException('You can save up to 10 addresses.');
          const value = {
            id: operation === 'create' ? randomUUID() : addressId!,
            label: input.label.trim(),
            customerName: input.customerName.trim(),
            phone: input.phone.trim(),
            governorate: input.governorate.trim(),
            city: input.city.trim(),
            address: input.address.trim(),
          };
          if (operation === 'create') addresses.push(value);
          else addresses[index] = value;
          if (input.isDefault || !user.defaultAddressId)
            user.defaultAddressId = value.id;
        } else if (operation === 'delete') {
          addresses.splice(index, 1);
          if (user.defaultAddressId === addressId)
            user.defaultAddressId = addresses[0]?.id || null;
        } else user.defaultAddressId = addressId!;
        user.addresses = addresses;
        user.markModified('addresses');
        await user.save({ session });
        return this.safe(user);
      });
    } finally {
      await session.endSession();
    }
  }
  async changePassword(id: string, input: ChangePasswordDto) {
    if (
      Buffer.byteLength(input.newPassword, 'utf8') > 72 ||
      Buffer.byteLength(input.currentPassword, 'utf8') > 72
    )
      throw new BadRequestException(
        'Passwords must not exceed 72 UTF-8 bytes.',
      );
    const user = await this.users.findById(id).select('+passwordHash');
    if (
      !user ||
      !(await bcrypt.compare(input.currentPassword, user.passwordHash))
    )
      throw new BadRequestException('Current password is incorrect.');
    if (input.newPassword === input.currentPassword)
      throw new BadRequestException('Choose a different new password.');
    const changed = await this.users.updateOne(
      { _id: id, passwordHash: user.passwordHash },
      {
        $set: { passwordHash: await bcrypt.hash(input.newPassword, 12) },
        $inc: { tokenVersion: 1 },
      },
    );
    if (changed.modifiedCount !== 1)
      throw new BadRequestException(
        'Password changed in another session. Sign in again.',
      );
    return { message: 'Password changed. Sign in again on all devices.' };
  }
}
