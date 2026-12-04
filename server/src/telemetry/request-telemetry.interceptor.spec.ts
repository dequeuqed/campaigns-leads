import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { trace, type Span } from '@opentelemetry/api';
import { of } from 'rxjs';
import {
  CORRELATION_ID_HEADER,
  RequestTelemetryInterceptor,
} from './request-telemetry.interceptor.js';

const traceId = '8255fe3104478645d6ad6aa1c168b627';
const next: CallHandler = { handle: () => of('result') };

function httpContext(routePath: string | undefined, setHeader: () => void) {
  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({
        route: routePath ? { path: routePath } : undefined,
      }),
      getResponse: () => ({ setHeader }),
    }),
  } as unknown as ExecutionContext;
}

describe('RequestTelemetryInterceptor', () => {
  const interceptor = new RequestTelemetryInterceptor();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('names the request span after the route and returns the trace id', () => {
    const setAttribute = vi.fn();
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue({
      setAttribute,
      spanContext: () => ({ traceId }),
    } as unknown as Span);
    const setHeader = vi.fn();

    interceptor.intercept(httpContext('/api/campaigns/:id', setHeader), next);

    expect(setAttribute).toHaveBeenCalledWith(
      'http.route',
      '/api/campaigns/:id',
    );
    expect(setHeader).toHaveBeenCalledWith(CORRELATION_ID_HEADER, traceId);
  });

  it('changes nothing when telemetry is off', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(undefined);
    const setHeader = vi.fn();

    interceptor.intercept(httpContext('/api/campaigns', setHeader), next);

    expect(setHeader).not.toHaveBeenCalled();
  });
});
