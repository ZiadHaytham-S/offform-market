import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { AccountService } from './account.service.js';
import {
  ChangePasswordDto,
  SavedAddressDto,
  UpdateProfileDto,
} from './dto/account.dto.js';
interface CustomerRequest {
  user: { userId: string };
}

@Controller('account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly account: AccountService) {}
  @Get() profile(@Req() req: CustomerRequest) {
    return this.account.profile(req.user.userId);
  }
  @Patch() update(
    @Req() req: CustomerRequest,
    @Body() input: UpdateProfileDto,
  ) {
    return this.account.updateProfile(req.user.userId, input);
  }
  @Post('password')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  password(@Req() req: CustomerRequest, @Body() input: ChangePasswordDto) {
    return this.account.changePassword(req.user.userId, input);
  }
  @Post('addresses') create(
    @Req() req: CustomerRequest,
    @Body() input: SavedAddressDto,
  ) {
    return this.account.address(req.user.userId, 'create', undefined, input);
  }
  @Patch('addresses/:id') updateAddress(
    @Req() req: CustomerRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SavedAddressDto,
  ) {
    return this.account.address(req.user.userId, 'update', id, input);
  }
  @Delete('addresses/:id') remove(
    @Req() req: CustomerRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.account.address(req.user.userId, 'delete', id);
  }
  @Post('addresses/:id/default') setDefault(
    @Req() req: CustomerRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.account.address(req.user.userId, 'default', id);
  }
}
