import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TerminusModule } from '@nestjs/terminus';
import type { Env } from '../config/env.schema.js';
import { HealthController } from './health.controller.js';

/**
 * After SIGTERM, readiness answers 503 for this long before the app closes, so
 * the platform stops sending requests to a replica that is going away.
 */
const SHUTDOWN_DRAIN_MS = 5_000;

@Module({
  imports: [
    TerminusModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        // No delay locally, so watch-mode restarts stay instant.
        gracefulShutdownTimeoutMs:
          config.get('NODE_ENV', { infer: true }) === 'production'
            ? SHUTDOWN_DRAIN_MS
            : 0,
      }),
    }),
  ],
  controllers: [HealthController],
})
export class HealthModule {}
