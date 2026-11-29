import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { type AuthenticatedRequest, Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { MemberRole } from '../generated/prisma/client.js';
import { BillingService } from './billing.service.js';

@UseGuards(SessionGuard, RolesGuard)
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('usage')
  @Roles(MemberRole.OWNER)
  getUsage(@Req() req: AuthenticatedRequest) {
    return this.billingService.getUsageSummary(req.session.sellerId);
  }
}
