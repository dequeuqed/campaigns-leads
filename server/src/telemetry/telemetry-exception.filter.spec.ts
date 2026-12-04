import { type ArgumentsHost, NotFoundException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { SpanStatusCode, trace, type Span } from '@opentelemetry/api';
import { TelemetryExceptionFilter } from './telemetry-exception.filter.js';

describe('TelemetryExceptionFilter', () => {
  const host = {} as ArgumentsHost;
  const span = { recordException: vi.fn(), setStatus: vi.fn() };
  let baseCatch: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(span as unknown as Span);
    baseCatch = vi
      .spyOn(BaseExceptionFilter.prototype, 'catch')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('records an unexpected error on the request span and keeps the default response', () => {
    const error = new Error('boom');

    new TelemetryExceptionFilter().catch(error, host);

    expect(span.recordException).toHaveBeenCalledWith(error);
    expect(span.setStatus).toHaveBeenCalledWith({ code: SpanStatusCode.ERROR });
    expect(baseCatch).toHaveBeenCalledWith(error, host);
  });

  it('leaves expected HTTP errors such as 404 out of the exceptions', () => {
    const notFound = new NotFoundException();

    new TelemetryExceptionFilter().catch(notFound, host);

    expect(span.recordException).not.toHaveBeenCalled();
    expect(baseCatch).toHaveBeenCalledWith(notFound, host);
  });
});
