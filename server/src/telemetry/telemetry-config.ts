export interface TelemetryConfig {
  connectionString: string;
  clientId: string;
}

export function readTelemetryConfig(
  env: NodeJS.ProcessEnv = process.env,
): TelemetryConfig | undefined {
  const connectionString = env.APPLICATIONINSIGHTS_CONNECTION_STRING;
  const clientId = env.AZURE_CLIENT_ID;
  if (!connectionString || !clientId || env.OTEL_SDK_DISABLED === 'true') {
    return undefined;
  }
  return { connectionString, clientId };
}
