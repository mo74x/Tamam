import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { type AuthenticatedRequest, Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { ChannelType, MemberRole } from '../generated/prisma/client.js';
import { SellersService } from './sellers.service.js';

const UpdateSettingsSchema = z.object({
  businessName: z.string().min(2).max(100).optional(),
  matchWindowBeforeMs: z.number().int().min(60_000).max(3_600_000).optional(),
  matchWindowAfterMs: z.number().int().min(60_000).max(7_200_000).optional(),
  waitingDebounceMs: z.number().int().min(0).max(120_000).optional(),
  retentionDays: z.number().int().min(7).max(90).optional(),
  replyTemplates: z.record(z.string(), z.string().max(1000)).optional(),
});

const CreateChannelSchema = z.object({
  type: z.nativeEnum(ChannelType),
  phoneNumberId: z.string().min(3).max(64).optional(),
  wabaId: z.string().min(3).max(64).optional(),
  accessToken: z.string().min(10).max(1000).optional(),
});

const AddTeamMemberSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().min(8).max(20),
  role: z.nativeEnum(MemberRole).default(MemberRole.MODERATOR),
});

@UseGuards(SessionGuard, RolesGuard)
@Controller()
export class SellersController {
  constructor(private readonly sellersService: SellersService) {}

  @Get('settings')
  @Roles(MemberRole.OWNER)
  getSettings(@Req() req: AuthenticatedRequest) {
    return this.sellersService.getSettings(req.session.sellerId);
  }

  @Patch('settings')
  @Roles(MemberRole.OWNER)
  updateSettings(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.sellersService.updateSettings(req.session.sellerId, parsed.data);
  }

  @Get('channels')
  @Roles(MemberRole.OWNER)
  listChannels(@Req() req: AuthenticatedRequest) {
    return this.sellersService.listChannels(req.session.sellerId);
  }

  @Post('channels')
  @Roles(MemberRole.OWNER)
  createChannel(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = CreateChannelSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.sellersService.createChannel(req.session.sellerId, parsed.data);
  }

  @Delete('channels/:id')
  @Roles(MemberRole.OWNER)
  deleteChannel(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.sellersService.deleteChannel(req.session.sellerId, id);
  }

  @Post('sellers/evidence-secret/rotate')
  @Roles(MemberRole.OWNER)
  rotateEvidenceSecret(@Req() req: AuthenticatedRequest) {
    return this.sellersService.rotateEvidenceSecret(
      req.session.sellerId,
      req.session.memberId,
    );
  }

  @Get('team')
  @Roles(MemberRole.OWNER)
  listTeam(@Req() req: AuthenticatedRequest) {
    return this.sellersService.listTeam(req.session.sellerId);
  }

  @Post('team')
  @Roles(MemberRole.OWNER)
  addTeamMember(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = AddTeamMemberSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.sellersService.addTeamMember(req.session.sellerId, parsed.data);
  }

  @Delete('team/:memberId')
  @Roles(MemberRole.OWNER)
  removeTeamMember(@Req() req: AuthenticatedRequest, @Param('memberId') memberId: string) {
    return this.sellersService.removeTeamMember(
      req.session.sellerId,
      memberId,
      req.session.memberId,
    );
  }

  @Post('sellers/test-roundtrip')
  @Roles(MemberRole.OWNER, MemberRole.MODERATOR)
  runTestRoundtrip(@Req() req: AuthenticatedRequest) {
    return this.sellersService.runTestRoundtrip(req.session.sellerId);
  }
}
