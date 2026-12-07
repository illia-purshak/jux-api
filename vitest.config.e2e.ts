import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) process.loadEnvFile('.env');

if (!process.env.POSTGRES_TEST_DATABASE)
  throw new Error('POSTGRES_TEST_DATABASE is not set (see .env.example)');
process.env.POSTGRES_DATABASE = process.env.POSTGRES_TEST_DATABASE;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,

    env: { NODE_ENV: 'production', THROTTLE_LIMIT: '3' },
    root: './',
    include: ['test/e2e/**/*.e2e-spec.ts'],
    globalSetup: ['./test/e2e/e2e.global-setup.ts'],
    fileParallelism: false,
  },
});
