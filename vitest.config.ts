import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "src/shared"),
    },
  },
  test: {
    globals: true,
    include: ["src/**/*.test.ts", "apps/mobile/src/**/*.test.ts"],
  },
});
