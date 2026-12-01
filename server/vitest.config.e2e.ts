import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

const testEnvFile = '.env.test';
const testEnv = existsSync(testEnvFile)
  ? (parseEnv(readFileSync(testEnvFile, 'utf8')) as Record<string, string>)
  : {};

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    env: testEnv,
  },
});
