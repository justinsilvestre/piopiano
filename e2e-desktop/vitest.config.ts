import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["e2e-desktop/**/*.test.ts"],
    environment: "node",
    globals: true,
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
