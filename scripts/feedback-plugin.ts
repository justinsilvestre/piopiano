import { mkdir, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import {
  FEEDBACK_PATH,
  feedbackFileName,
  formatFeedbackReport,
  isFeedbackReport,
} from "#web/feedback-report.ts";

/**
 * Has the development server save feedback reports sent from the app as gitignored Markdown files
 * in `folder`, where an agent working on the code can read them.
 */
export function feedbackPlugin(folder: string): Plugin {
  return {
    name: "piopiano-feedback",
    configureServer(server) {
      server.middlewares.use(FEEDBACK_PATH, async (request, response) => {
        const report = await readJson(request).catch(() => null);
        if (request.method !== "POST" || !isFeedbackReport(report)) {
          response.statusCode = 400;
          response.end();
          return;
        }
        const file = path.join(folder, feedbackFileName(report));
        await mkdir(folder, { recursive: true });
        await writeFile(file, formatFeedbackReport(report));
        server.config.logger.info(`Feedback saved to ${file}`);
        response.end();
      });
    },
  };
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  let body = "";
  for await (const chunk of request) body += chunk;
  return JSON.parse(body);
}
