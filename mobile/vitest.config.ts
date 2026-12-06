import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const stub = (f: string) => resolve(__dirname, "src/test", f);

// Tes komponen berjalan di Node dengan react-test-renderer; modul native diganti stub ringan.
export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "react-native-svg": stub("svg-stub.tsx"),
      "react-native-safe-area-context": stub("misc-stubs.tsx"),
      "@react-native-async-storage/async-storage": stub("misc-stubs.tsx"),
      "react-native": stub("rn-stub.tsx"),
    },
  },
  test: { environment: "node", include: ["src/**/*.test.{ts,tsx}"] },
});
