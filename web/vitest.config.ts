import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

const testDb = process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/kosttertib_test";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    globalSetup: ["./src/test/global-setup.ts"],
    // Satu basis data uji bersama: file tes dijalankan berurutan.
    fileParallelism: false,
    testTimeout: 30_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: testDb,
      AUTH_SECRET: "test-secret-test-secret-test-secret-0123456789",
      UPLOAD_DIR: join(tmpdir(), "kosttertib-test-uploads"),
    },
  },
});
