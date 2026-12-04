import type { IncomingMessage } from 'node:http';

const HEALTH_PATH_PREFIX = '/api/health/';

export function isHealthCheck(request: IncomingMessage): boolean {
  return request.url?.startsWith(HEALTH_PATH_PREFIX) ?? false;
}

// Query strings carry free-text search and may carry tokens; telemetry keeps the path only.
export function redactQueryString(
  request: IncomingMessage,
): Record<string, string> {
  return request.url?.includes('?') ? { 'url.query': 'REDACTED' } : {};
}
