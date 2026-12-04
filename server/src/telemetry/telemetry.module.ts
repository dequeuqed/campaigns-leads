import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { RequestTelemetryInterceptor } from './request-telemetry.interceptor.js';
import { TelemetryExceptionFilter } from './telemetry-exception.filter.js';
import { TelemetryShutdown } from './telemetry-shutdown.service.js';

@Module({
  providers: [
    { provide: APP_INTERCEPTOR, useClass: RequestTelemetryInterceptor },
    { provide: APP_FILTER, useClass: TelemetryExceptionFilter },
    TelemetryShutdown,
  ],
})
export class TelemetryModule {}
