import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WhatsAppModule } from '../channels/whatsapp/whatsapp.module.js';
import { SellersController } from './sellers.controller.js';
import { SellersService } from './sellers.service.js';

@Module({
  imports: [AuthModule, WhatsAppModule, BullModule.registerQueue({ name: 'matching' })],
  controllers: [SellersController],
  providers: [SellersService],
})
export class SellersModule {}
