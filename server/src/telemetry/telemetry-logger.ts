import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import { logs, SeverityNumber } from '@opentelemetry/api-logs';

interface JsonLogOptions {
  context: string;
  logLevel: LogLevel;
  writeStreamType?: 'stdout' | 'stderr';
  errorStack?: unknown;
  params?: Record<string, unknown>;
  error?: Error;
}

const SENSITIVE_KEYS = [
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'authorization',
  'cookie',
  'secret',
  'apiKey',
  'connectionString',
  'databaseUrl',
  'DATABASE_URL',
];

const SEVERITY: Record<LogLevel, SeverityNumber> = {
  verbose: SeverityNumber.TRACE,
  debug: SeverityNumber.DEBUG,
  log: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
  fatal: SeverityNumber.FATAL,
};

/**
 * JSON logs that carry the request's trace id as `correlationId`, and a copy of each
 * record sent to Application Insights. Records also stay on stdout, which still has
 * them when the app fails before telemetry starts.
 */
export class TelemetryLogger extends ConsoleLogger {
  protected override getJsonLogObject(
    message: unknown,
    options: JsonLogOptions,
  ) {
    const logObject = super.getJsonLogObject(message, options);
    const spanContext = trace.getActiveSpan()?.spanContext();
    return spanContext
      ? { ...logObject, correlationId: spanContext.traceId }
      : logObject;
  }

  protected override printAsJson(
    message: unknown,
    options: JsonLogOptions,
  ): void {
    super.printAsJson(message, options);
    // A no-op until instrumentation.ts registers Azure Monitor.
    logs.getLogger('campaigns-api').emit({
      severityNumber: SEVERITY[options.logLevel],
      severityText: options.logLevel,
      body: toLogBody(message),
      attributes: options.context ? { 'nest.context': options.context } : {},
    });
  }
}

function toLogBody(message: unknown): string {
  if (typeof message === 'string') {
    return message;
  }
  try {
    return JSON.stringify(message) ?? String(message);
  } catch {
    return String(message);
  }
}

export function createAppLogger(json: boolean): TelemetryLogger {
  return new TelemetryLogger({ json, redact: SENSITIVE_KEYS });
}
