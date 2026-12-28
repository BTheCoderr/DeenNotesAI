import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["src/**/*.test.ts", "apps/mobile/src/**/*.test.ts"],
  },
});
