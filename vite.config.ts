import elm from "vite-plugin-elm";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [elm()],
  server: { port: 5173 },
  build: { target: "es2022" },
  test: {
    include: ["src/**/*.test.ts", "e2e/**/*.test.ts"],
    environment: "node",
  },
});
