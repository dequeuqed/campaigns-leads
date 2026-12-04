import {
  isHealthCheck,
  redactQueryString,
} from './telemetry/http-telemetry.js';
import { readTelemetryConfig } from './telemetry/telemetry-config.js';

async function startTelemetry(
  connectionString: string,
  clientId: string,
): Promise<void> {
  // The ESM hook must be registered before the application modules load.
  await import('@azure/monitor-opentelemetry/loader');
  const [{ useAzureMonitor }, { ManagedIdentityCredential }] =
    await Promise.all([
      import('@azure/monitor-opentelemetry'),
      import('@azure/identity'),
    ]);

  const http = {
    enabled: true,
    ignoreIncomingRequestHook: isHealthCheck,
    startIncomingSpanHook: redactQueryString,
  };

  useAzureMonitor({
    azureMonitorExporterOptions: {
      connectionString,
      credential: new ManagedIdentityCredential({ clientId }),
    },
    samplingRatio: 1,
    tracesPerSecond: 0,
    instrumentationOptions: { http, postgreSql: { enabled: true } },
  });
}

const config = readTelemetryConfig();

if (config) {
  try {
    await startTelemetry(config.connectionString, config.clientId);
  } catch (error) {
    console.error(
      'Azure Monitor telemetry failed to start; the API runs without it.',
      error,
    );
  }
}
