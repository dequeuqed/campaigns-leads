import { type ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { SpanStatusCode, trace } from '@opentelemetry/api';

// Nest handles every error itself, so without this the request span never sees the exception.
@Catch()
export class TelemetryExceptionFilter extends BaseExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost): void {
    if (!(exception instanceof HttpException)) {
      recordUnexpectedError(exception);
    }
    super.catch(exception, host);
  }
}

function recordUnexpectedError(exception: unknown): void {
  const span = trace.getActiveSpan();
  if (!span) {
    return;
  }
  span.recordException(
    exception instanceof Error ? exception : String(exception),
  );
  span.setStatus({ code: SpanStatusCode.ERROR });
}
