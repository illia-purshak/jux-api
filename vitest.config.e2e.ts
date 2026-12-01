import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

if (existsSync(".env")) process.loadEnvFile(".env");
// e2e must never touch the dev DB: refuse to run without an explicit test DB
if (!process.env.POSTGRES_TEST_DATABASE) throw new Error("POSTGRES_TEST_DATABASE is not set (see .env.example)");
process.env.POSTGRES_DATABASE = process.env.POSTGRES_TEST_DATABASE;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    // small limit keeps the rate-limit e2e fast; the spec reads it back from env
    env: { NODE_ENV: "production", THROTTLE_LIMIT: "3" },
    root: "./",
    include: ["test/e2e/**/*.e2e-spec.ts"],
    globalSetup: ["./test/e2e/e2e.global-setup.ts"],
    fileParallelism: false,
  },
});
