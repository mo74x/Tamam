import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EvidenceModule } from '../evidence/evidence.module.js';
import { DeviceMonitorService } from './device-monitor.service.js';
import { DevicesController } from './devices.controller.js';

@Module({
  imports: [AuthModule, EvidenceModule, BullModule.registerQueue({ name: 'replies' })],
  controllers: [DevicesController],
  providers: [DeviceMonitorService],
})
export class DevicesModule {}
