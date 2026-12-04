import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { readTelemetryConfig } from './telemetry-config.js';

// The exporter sends in batches; without a flush, a replica stopped by a deploy or
// scale-in loses its last seconds of telemetry, including errors before a crash.
@Injectable()
export class TelemetryShutdown implements OnApplicationShutdown {
  async onApplicationShutdown(): Promise<void> {
    if (!readTelemetryConfig()) {
      return;
    }
    const { shutdownAzureMonitor } =
      await import('@azure/monitor-opentelemetry');
    await shutdownAzureMonitor();
  }
}
