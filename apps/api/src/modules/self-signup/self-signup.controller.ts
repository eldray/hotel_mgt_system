import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { Response } from 'express';
import { SelfSignupService } from './self-signup.service';
import { Public } from '../../common/decorators/public.decorator';
import { RegisterHotelDto } from './dto/register-hotel.dto';

const REFRESH_COOKIE = 'staymaster_rt'; // must match auth.controller.ts

@Controller('auth')
export class SelfSignupController {
  constructor(private readonly selfSignup: SelfSignupService) {}

  @Public()
  @Post('register-hotel')
  @HttpCode(201)
  async registerHotel(@Body() dto: RegisterHotelDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.selfSignup.register(dto);

    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return {
      tenant: result.tenant,
      property: result.property,
      user: result.user,
      accessToken: result.accessToken,
    };
  }
}
