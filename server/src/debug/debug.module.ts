import { Module } from '@nestjs/common';
import { DebugController } from './debug.controller.js';

// Registered only when DEBUG_ERROR_ROUTE=true (see AppModule): a public route that
// throws would let anyone fill the alert inbox. Turned on for an alert test, then off.
@Module({ controllers: [DebugController] })
export class DebugModule {}
