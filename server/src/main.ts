import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { Env } from './config/env.schema.js';
import { createAppLogger } from './telemetry/telemetry-logger.js';

async function bootstrap() {
  // Logs are held back until the logger below is configured.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // One JSON object per line in production, so log queries can filter by field.
  app.useLogger(
    createAppLogger(config.get('NODE_ENV', { infer: true }) === 'production'),
  );
  configureApp(app);
  app.enableShutdownHooks();

  await app.listen(config.get('PORT', { infer: true }), '0.0.0.0');
}
await bootstrap();
