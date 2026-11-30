import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { type AuthenticatedRequest, Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { DecisionActor, MemberRole, ProofStatus } from '../generated/prisma/client.js';
import { DashboardService } from './dashboard.service.js';

const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

const ListProofsQuerySchema = z.object({
  status: z.nativeEnum(ProofStatus).optional(),
  from: z.string().regex(DATE_ISO_RE).optional(),
  to: z.string().regex(DATE_ISO_RE).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

const ExportProofsQuerySchema = z.object({
  status: z.nativeEnum(ProofStatus).optional(),
  from: z.string().regex(DATE_ISO_RE).optional(),
  to: z.string().regex(DATE_ISO_RE).optional(),
});

const ConfirmProofSchema = z.object({
  evidenceId: z.string().cuid().optional(),
  manualAmountPiasters: z.string().regex(/^\d+$/).optional(),
  note: z.string().max(500).optional(),
});

const RejectProofSchema = z.object({
  isFraud: z.boolean().optional(),
  note: z.string().max(500).optional(),
});

const ListEvidenceQuerySchema = z.object({
  claimed: z.enum(['true', 'false']).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

const ManualEvidenceSchema = z.object({
  rawText: z.string().min(8).max(2000),
  receivedAt: z.string().datetime().optional(),
});

const ListAuditLogsQuerySchema = z.object({
  entityType: z
    .enum(['PROOF', 'EVIDENCE', 'MATCH', 'DEVICE', 'SELLER', 'TEAM_MEMBER', 'BILLING'])
    .optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

@UseGuards(SessionGuard, RolesGuard)
@Roles(MemberRole.OWNER, MemberRole.MODERATOR)
@Controller()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @SkipThrottle()
  @Get('proofs')
  listProofs(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const parsed = ListProofsQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.dashboardService.listProofs(req.session.sellerId, parsed.data);
  }

  @SkipThrottle()
  @Get('proofs/export.csv')
  async exportProofsCsv(
    @Req() req: AuthenticatedRequest,
    @Query() query: unknown,
    @Res() res: Response,
  ) {
    const parsed = ExportProofsQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { filename, csv } = await this.dashboardService.exportProofsCsv(
      req.session.sellerId,
      parsed.data,
    );
    res
      .status(200)
      .setHeader('Content-Type', 'text/csv; charset=utf-8')
      .setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      .send(csv);
  }

  @SkipThrottle()
  @Get('proofs/:id')
  getProofDetail(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.dashboardService.getProofDetail(req.session.sellerId, id);
  }

  @Post('proofs/:id/confirm')
  confirmProof(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = ConfirmProofSchema.safeParse(body ?? {});
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.dashboardService.confirmProof({
      sellerId: req.session.sellerId,
      proofId: id,
      actorRole: req.session.role as DecisionActor,
      actorId: req.session.memberId,
      ...parsed.data,
    });
  }

  @Post('proofs/:id/reject')
  rejectProof(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = RejectProofSchema.safeParse(body ?? {});
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.dashboardService.rejectProof({
      sellerId: req.session.sellerId,
      proofId: id,
      actorRole: req.session.role as DecisionActor,
      actorId: req.session.memberId,
      ...parsed.data,
    });
  }

  @SkipThrottle()
  @Get('evidence')
  listEvidence(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const parsed = ListEvidenceQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.dashboardService.listEvidence(req.session.sellerId, {
      claimed:
        parsed.data.claimed === 'true'
          ? true
          : parsed.data.claimed === 'false'
            ? false
            : undefined,
      cursor: parsed.data.cursor,
      limit: parsed.data.limit,
    });
  }

  @Post('evidence')
  ingestManualEvidence(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = ManualEvidenceSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.dashboardService.ingestManualEvidence({
      sellerId: req.session.sellerId,
      ...parsed.data,
    });
  }

  @SkipThrottle()
  @Get('summary/daily')
  getDailySummary(@Req() req: AuthenticatedRequest) {
    return this.dashboardService.getDailySummary(req.session.sellerId);
  }

  @SkipThrottle()
  @Get('audit-logs')
  @Roles(MemberRole.OWNER)
  listAuditLogs(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const parsed = ListAuditLogsQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.dashboardService.listAuditLogs(req.session.sellerId, parsed.data);
  }
}
