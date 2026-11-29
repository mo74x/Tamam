import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { z } from 'zod';
import { type AuthenticatedRequest, Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { SellerTokenGuard } from '../evidence/guards/seller-token.guard.js';
import { MemberRole, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const HeartbeatSchema = z.object({
  deviceId: z.string().cuid().optional(),
  deviceLabel: z.string().min(2).max(80),
  appVersion: z.string().min(1).max(20),
});

const RegisterDeviceSchema = z.object({
  deviceLabel: z.string().min(2).max(80),
  appVersion: z.string().min(1).max(20).default('1.0.0'),
});

@Controller('devices')
export class DevicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post(':sellerId/heartbeat')
  @UseGuards(SellerTokenGuard)
  async heartbeat(@Param('sellerId') sellerId: string, @Body() body: unknown) {
    const parsed = HeartbeatSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const { deviceId, deviceLabel, appVersion } = parsed.data;
    const now = new Date();

    let resolvedId: string;
    if (deviceId) {
      const updated = await this.prisma.device.updateMany({
        where: { id: deviceId, sellerId },
        data: { lastHeartbeatAt: now, appVersion, offlineAlerted: false },
      });
      if (updated.count === 0) {
        throw new NotFoundException('Device not found for seller');
      }
      resolvedId = deviceId;
    } else {
      const device = await this.prisma.device.upsert({
        where: { sellerId_deviceLabel: { sellerId, deviceLabel } },
        update: { appVersion, lastHeartbeatAt: now, offlineAlerted: false },
        create: { sellerId, deviceLabel, appVersion, lastHeartbeatAt: now },
      });
      resolvedId = device.id;
    }

    return {
      ok: true,
      deviceId: resolvedId,
      serverTime: now.toISOString(),
      nextHeartbeatSec: 900,
    };
  }

  @Get()
  @UseGuards(SessionGuard, RolesGuard)
  @Roles(MemberRole.OWNER, MemberRole.MODERATOR)
  async listDevices(@Req() req: AuthenticatedRequest) {
    const devices = await this.prisma.device.findMany({
      where: { sellerId: req.session.sellerId },
      select: {
        id: true,
        deviceLabel: true,
        appVersion: true,
        lastHeartbeatAt: true,
        offlineAlerted: true,
        createdAt: true,
        tokenHash: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    return devices.map(({ tokenHash, ...rest }) => ({
      ...rest,
      hasToken: Boolean(tokenHash),
    }));
  }

  @Post('register')
  @UseGuards(SessionGuard, RolesGuard)
  @Roles(MemberRole.OWNER)
  async registerDevice(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = RegisterDeviceSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const token = randomBytes(24).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');

    try {
      const device = await this.prisma.device.create({
        data: {
          sellerId: req.session.sellerId,
          deviceLabel: parsed.data.deviceLabel.trim(),
          appVersion: parsed.data.appVersion,
          tokenHash,
        },
        select: {
          id: true,
          deviceLabel: true,
          appVersion: true,
          lastHeartbeatAt: true,
          offlineAlerted: true,
          createdAt: true,
        },
      });
      return { device, token };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Device with this label already exists');
      }
      throw err;
    }
  }

  @Delete(':id')
  @UseGuards(SessionGuard, RolesGuard)
  @Roles(MemberRole.OWNER)
  async deleteDevice(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const res = await this.prisma.device.deleteMany({
      where: { id, sellerId: req.session.sellerId },
    });
    if (res.count === 0) throw new NotFoundException('Device not found');
    return { ok: true };
  }
}
