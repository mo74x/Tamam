import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { AppService, type HealthStatus } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @SkipThrottle()
  @Get()
  getRoot(): { service: string; status: 'ok' } {
    return this.appService.getRoot();
  }

  @SkipThrottle()
  @Get('health')
  async getHealth(): Promise<HealthStatus> {
    const result = await this.appService.checkHealth();
    if (result.status !== 'ok') {
      throw new ServiceUnavailableException(result);
    }
    return result;
  }
}
