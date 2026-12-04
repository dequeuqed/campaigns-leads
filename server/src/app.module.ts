import { Module } from '@nestjs/common';
import { ConditionalModule, ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { CampaignsModule } from './campaigns/campaigns.module.js';
import { createValidationPipe } from './common/validation.pipe.js';
import { envSchema } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { DebugModule } from './debug/debug.module.js';
import { HealthModule } from './health/health.module.js';
import { TelemetryModule } from './telemetry/telemetry.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    TelemetryModule,
    DatabaseModule,
    HealthModule,
    CampaignsModule,
    // A string condition would register the module when the variable is unset.
    ConditionalModule.registerWhen(
      DebugModule,
      (env) => env.DEBUG_ERROR_ROUTE === 'true',
      // Its skip message is a coloured text line printed before the JSON logger is set.
      { debug: false },
    ),
  ],
  providers: [{ provide: APP_PIPE, useFactory: createValidationPipe }],
})
export class AppModule {}
