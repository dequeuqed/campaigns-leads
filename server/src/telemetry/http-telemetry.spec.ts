import type { IncomingMessage } from 'node:http';
import { isHealthCheck, redactQueryString } from './http-telemetry.js';

const request = (url: string) => ({ url }) as IncomingMessage;

describe('isHealthCheck', () => {
  it('matches the probe endpoints', () => {
    expect(isHealthCheck(request('/api/health/live'))).toBe(true);
    expect(isHealthCheck(request('/api/health/ready'))).toBe(true);
  });

  it('does not match API endpoints', () => {
    expect(isHealthCheck(request('/api/campaigns'))).toBe(false);
  });
});

describe('redactQueryString', () => {
  it('replaces the whole query string', () => {
    expect(
      redactQueryString(request('/api/campaigns?q=jane@example.com')),
    ).toEqual({
      'url.query': 'REDACTED',
    });
  });

  it('adds nothing when there is no query string', () => {
    expect(redactQueryString(request('/api/campaigns'))).toEqual({});
  });
});
