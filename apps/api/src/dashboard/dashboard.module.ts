import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EvidenceModule } from '../evidence/evidence.module.js';
import { MatchingModule } from '../matching/matching.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [AuthModule, EvidenceModule, MatchingModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
