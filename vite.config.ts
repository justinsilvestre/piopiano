import path from "node:path";
import { loadEnv, type ProxyOptions } from "vite";
import elm from "vite-plugin-elm";
import { defineConfig } from "vitest/config";
import { elmTracePlugin } from "./scripts/elm-trace-plugin.ts";
import { feedbackPlugin } from "./scripts/feedback-plugin.ts";

/** The path under which the development server forwards requests to the assistant's server. */
const ASSISTANT_PROXY_PATH = "/ollama";

export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), "").OLLAMA_PROXY_TARGET;
  return {
    plugins: [elm(), elmTracePlugin(), feedbackPlugin(path.resolve("docs"))],
    server: {
      port: 5173,
      proxy: target
        ? { [ASSISTANT_PROXY_PATH]: assistantProxy(target) }
        : undefined,
    },
    build: { target: "es2022" },
    test: {
      include: [
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "e2e/**/*.test.ts",
        "scripts/**/*.test.ts",
        "benchmarks/**/*.test.ts",
      ],
      environment: "node",
      globals: true,
    },
  };
});

/**
 * Forwards requests to the assistant's server from the app's own origin, so that the browser needs no CORS
 * permission from it. The Origin header is dropped, since Ollama refuses origins it was not told to allow.
 */
function assistantProxy(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    rewrite: (path) => path.slice(ASSISTANT_PROXY_PATH.length),
    configure: (proxy) => {
      proxy.on("proxyReq", (request) => request.removeHeader("origin"));
    },
  };
}
