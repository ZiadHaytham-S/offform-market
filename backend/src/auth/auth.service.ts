import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
  HttpException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import type { Model, Connection } from 'mongoose';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { User, UserDocument } from './user.schema.js';
import {
  EmailVerification,
  VerificationDocument,
} from './verification.schema.js';
import { VerifyCodeDto } from './dto/verify.dto.js';
import { MailService } from './mail.service.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    private readonly jwt: JwtService,
    @InjectModel(EmailVerification.name)
    private readonly verifications: Model<VerificationDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async register(input: RegisterDto) {
    if (Buffer.byteLength(input.password, 'utf8') > 72)
      throw new BadRequestException('Password must not exceed 72 UTF-8 bytes.');
    const email = input.email.trim().toLowerCase();
    if (await this.users.exists({ email })) {
      throw new ConflictException('An account with this email already exists.');
    }

    const now = new Date();
    const code = String(randomInt(100000, 1000000));
    let record: VerificationDocument | null;
    try {
      record = await this.verifications
        .findOneAndUpdate(
          { email, nextSendAt: { $lte: now }, sentCount: { $lt: 5 } },
          {
            $set: {
              name: input.name.trim(),
              passwordHash: await bcrypt.hash(input.password, 12),
              codeHash: this.hashCode(email, code),
              expiresAt: new Date(Date.now() + 600000),
              nextSendAt: new Date(Date.now() + 60000),
              attempts: 0,
              delivered: false,
              consumedAt: null,
              purgeAt: new Date(Date.now() + 86400000),
            },
            $inc: { sentCount: 1 },
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: false },
        )
        .exec();
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      )
        throw new HttpException(
          'Wait 60 seconds between emails. A maximum of 5 codes can be sent per address in 24 hours.',
          429,
        );
      throw error;
    }
    if (!record) throw new BadRequestException('Unable to start verification.');
    await this.deliver(record, code);
    return {
      verificationRequired: true,
      email,
      expiresIn: 600,
      resendAfter: 60,
    };
  }

  private hashCode(email: string, code: string) {
    return createHmac(
      'sha256',
      this.config.get<string>('OTP_SECRET') ||
        this.config.getOrThrow<string>('JWT_SECRET'),
    )
      .update(`${email}:${code}`)
      .digest('hex');
  }

  private async deliver(record: VerificationDocument, code: string) {
    const codeHash = this.hashCode(record.email, code);
    try {
      await this.mail.sendVerification(record.email, code);
      await this.verifications.updateOne(
        { _id: record._id, codeHash },
        { delivered: true },
      );
    } catch (error) {
      await this.verifications.updateOne(
        { _id: record._id, codeHash },
        { expiresAt: new Date(0), delivered: false },
      );
      throw error;
    }
  }

  async resend(inputEmail: string) {
    const email = inputEmail.trim().toLowerCase();
    const code = String(randomInt(100000, 1000000));
    const record = await this.verifications
      .findOneAndUpdate(
        {
          email,
          consumedAt: null,
          nextSendAt: { $lte: new Date() },
          sentCount: { $lt: 5 },
        },
        {
          $set: {
            codeHash: this.hashCode(email, code),
            expiresAt: new Date(Date.now() + 600000),
            nextSendAt: new Date(Date.now() + 60000),
            attempts: 0,
            delivered: false,
          },
          $inc: { sentCount: 1 },
        },
        { returnDocument: 'after' },
      )
      .exec();
    if (!record)
      throw new HttpException(
        'Please wait before requesting a new code, or start registration again.',
        429,
      );
    await this.deliver(record, code);
    return {
      verificationRequired: true,
      email,
      expiresIn: 600,
      resendAfter: 60,
    };
  }

  async verifyEmail(input: VerifyCodeDto) {
    const email = input.email.trim().toLowerCase();
    const record = await this.verifications
      .findOneAndUpdate(
        {
          email,
          delivered: true,
          consumedAt: null,
          expiresAt: { $gt: new Date() },
          attempts: { $lt: 5 },
        },
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      )
      .select('+codeHash +passwordHash')
      .exec();
    if (
      !record ||
      !timingSafeEqual(
        Buffer.from(record.codeHash, 'hex'),
        Buffer.from(this.hashCode(email, input.code), 'hex'),
      )
    )
      throw new BadRequestException(
        'The code is invalid, expired or has reached its attempt limit.',
      );
    const session = await this.connection.startSession();
    let verified: UserDocument | undefined;
    try {
      await session.withTransaction(async () => {
        const consumed = await this.verifications.updateOne(
          {
            _id: record._id,
            codeHash: record.codeHash,
            delivered: true,
            consumedAt: null,
            expiresAt: { $gt: new Date() },
          },
          {
            consumedAt: new Date(),
            $unset: { codeHash: '', passwordHash: '' },
          },
          { session },
        );
        if (consumed.modifiedCount !== 1)
          throw new BadRequestException(
            'This code has already been used or replaced.',
          );
        const [user] = await this.users.create(
          [
            {
              name: record.name,
              email,
              passwordHash: record.passwordHash,
              emailVerifiedAt: new Date(),
            },
          ],
          { session },
        );
        verified = user;
      });
    } finally {
      await session.endSession();
    }
    if (!verified)
      throw new BadRequestException('Verification could not be completed.');
    return this.createSession(verified);
  }

  async login(input: LoginDto) {
    if (Buffer.byteLength(input.password, 'utf8') > 72)
      throw new UnauthorizedException('Email or password is incorrect.');
    const user = await this.users
      .findOne({ email: input.email.trim().toLowerCase() })
      .select('+passwordHash');
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Email or password is incorrect.');
    }
    if (!user.emailVerifiedAt)
      throw new UnauthorizedException(
        'Please verify your email before signing in.',
      );
    return this.createSession(user);
  }

  private async createSession(user: UserDocument) {
    const payload = {
      sub: user._id.toString(),
      tokenVersion: user.tokenVersion || 0,
      email: user.email,
      role: user.role,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: {
        id: payload.sub,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
