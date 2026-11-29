import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { WhatsAppModule } from '../channels/whatsapp/whatsapp.module.js';
import { RepliesProcessor } from './replies.processor.js';

@Module({
  imports: [WhatsAppModule, BillingModule, BullModule.registerQueue({ name: 'replies' })],
  providers: [RepliesProcessor],
})
export class RepliesModule {}
