import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

@Injectable()
export class RequestTelemetryInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const span = trace.getActiveSpan();
    if (span && context.getType() === 'http') {
      const http = context.switchToHttp();
      const route = http.getRequest<Request>().route as
        { path?: string } | undefined;
      // Without a route the exporter names requests by path, one operation per campaign id.
      if (route?.path) {
        span.setAttribute('http.route', route.path);
      }
      http
        .getResponse<Response>()
        .setHeader(CORRELATION_ID_HEADER, span.spanContext().traceId);
    }
    return next.handle();
  }
}
