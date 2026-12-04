import { readTelemetryConfig } from './telemetry-config.js';

const configured = {
  APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=abc',
  AZURE_CLIENT_ID: 'client-id',
};

describe('readTelemetryConfig', () => {
  it('returns the config when the connection string and the identity are set', () => {
    expect(readTelemetryConfig(configured)).toStrictEqual({
      connectionString: 'InstrumentationKey=abc',
      clientId: 'client-id',
    });
  });

  it('turns telemetry off without a connection string', () => {
    expect(
      readTelemetryConfig({ AZURE_CLIENT_ID: 'client-id' }),
    ).toBeUndefined();
  });

  it('turns telemetry off without an identity to send with', () => {
    expect(
      readTelemetryConfig({
        APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=abc',
      }),
    ).toBeUndefined();
  });

  it('honours the OTEL_SDK_DISABLED kill switch', () => {
    expect(
      readTelemetryConfig({ ...configured, OTEL_SDK_DISABLED: 'true' }),
    ).toBeUndefined();
  });
});
