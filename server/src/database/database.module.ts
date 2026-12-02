import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../config/env.schema.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        type: 'postgres',
        url: config.get('DATABASE_URL', { infer: true }),
        uuidExtension: 'pgcrypto',
        installExtensions: false,
        autoLoadEntities: true,
        connectTimeoutMS: 2000,
        synchronize: false,
      }),
    }),
  ],
})
export class DatabaseModule {}
