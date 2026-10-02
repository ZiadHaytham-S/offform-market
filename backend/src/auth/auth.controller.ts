import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { Throttle } from '@nestjs/throttler';
import { ResendCodeDto, VerifyCodeDto } from './dto/verify.dto.js';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: string };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('verify-email')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  verify(@Body() input: VerifyCodeDto) {
    return this.auth.verifyEmail(input);
  }

  @Post('resend-code')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  resend(@Body() input: ResendCodeDto) {
    return this.auth.resend(input.email);
  }

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  register(@Body() input: RegisterDto) {
    return this.auth.register(input);
  }

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  login(@Body() input: LoginDto) {
    return this.auth.login(input);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
