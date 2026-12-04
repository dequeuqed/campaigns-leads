import { trace, type Span } from '@opentelemetry/api';
import { logs, SeverityNumber, type Logger } from '@opentelemetry/api-logs';
import { createAppLogger } from './telemetry-logger.js';

const traceId = '8255fe3104478645d6ad6aa1c168b627';

describe('TelemetryLogger', () => {
  let stdout: string[];
  const emit = vi.fn();

  const lastRecord = () =>
    JSON.parse(stdout.at(-1) ?? '{}') as Record<string, unknown>;

  beforeEach(() => {
    stdout = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });
    vi.spyOn(logs, 'getLogger').mockReturnValue({ emit } as unknown as Logger);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('adds the trace id as correlationId inside a request', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue({
      spanContext: () => ({ traceId }),
    } as unknown as Span);

    createAppLogger(true).log('Campaign created', 'CampaignsService');

    expect(lastRecord()).toMatchObject({
      message: 'Campaign created',
      context: 'CampaignsService',
      correlationId: traceId,
    });
  });

  it('logs without correlationId outside a request', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(undefined);

    createAppLogger(true).log('Nest application started');

    expect(lastRecord()).not.toHaveProperty('correlationId');
  });

  it('masks secrets in logged objects', () => {
    createAppLogger(true).log({
      user: 'jane',
      password: 'hunter2',
      headers: { Authorization: 'Bearer abc' },
    });

    const logged = stdout.join('');
    expect(logged).not.toContain('hunter2');
    expect(logged).not.toContain('Bearer abc');
    expect(logged).toContain('[REDACTED]');
  });

  it('sends a copy of each record to Application Insights with its severity', () => {
    createAppLogger(true).warn('Slow query', 'CampaignsService');

    expect(emit).toHaveBeenCalledWith({
      severityNumber: SeverityNumber.WARN,
      severityText: 'warn',
      body: 'Slow query',
      attributes: { 'nest.context': 'CampaignsService' },
    });
  });

  it('sends masked objects, never the raw secret', () => {
    createAppLogger(true).log({ token: 'abc123' });

    expect(JSON.stringify(emit.mock.calls)).not.toContain('abc123');
  });
});
