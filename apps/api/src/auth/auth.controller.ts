import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './decorators/roles.decorator.js';
import { SessionGuard } from './guards/session.guard.js';

const SignupSchema = z.object({
  businessName: z.string().min(2).max(100),
  ownerPhone: z.string().min(8).max(20),
  ownerName: z.string().min(2).max(80),
});

const RequestOtpSchema = z.object({
  phone: z.string().min(8).max(20),
});

const VerifyOtpSchema = z.object({
  phone: z.string().min(8).max(20).optional(),
  code: z.string().regex(/^\d{6}$/).optional(),
  selectionToken: z.string().uuid().optional(),
  sellerId: z.string().min(1).optional(),
});

const SESSION_COOKIE_MAX_AGE_MS = 7 * 86_400 * 1000;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async signup(@Body() body: unknown) {
    const parsed = SignupSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.authService.signup(parsed.data);
  }

  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async requestOtp(@Body() body: unknown) {
    const parsed = RequestOtpSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.authService.requestOtp(parsed.data.phone);
  }

  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async verifyOtp(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const result = await this.authService.verifyOtp(parsed.data);
    if (result.requiresSelection) {
      return result;
    }

    res.cookie('tamam_session', result.cookieToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_COOKIE_MAX_AGE_MS,
    });

    return { ok: true, member: result.member };
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@Req() req: AuthenticatedRequest) {
    const member = await this.authService.getSessionMember(
      req.session.memberId,
      req.session.sellerId,
    );
    return { member };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.session.sid);
    res.clearCookie('tamam_session', { path: '/' });
    return { ok: true };
  }
}
