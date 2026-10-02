import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { User, UserDocument, UserRole } from './user.schema.js';

interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  tokenVersion?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    if (!Types.ObjectId.isValid(payload.sub)) throw new UnauthorizedException();
    const user = await this.users.findById(payload.sub).lean().exec();
    if (!user || !user.emailVerifiedAt) throw new UnauthorizedException();
    if ((payload.tokenVersion || 0) !== (user.tokenVersion || 0))
      throw new UnauthorizedException('Session expired. Sign in again.');
    return {
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}
