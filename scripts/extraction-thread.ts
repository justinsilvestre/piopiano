/**
 * Runs on its own thread: reads score files with the app's extraction bundle under a jsdom window of its own,
 * and answers each request `{ file, parts }` with the score's steps and measures as JSON text, with null for each undefined value.
 * `parts` says which of the score's parts are read as the piano's.
 */
import fs from "node:fs";
import path from "node:path";
import { parentPort, workerData } from "node:worker_threads";
import { JSDOM } from "jsdom";
import type { PianoParts } from "#web/piano-staves.ts";

type Request = { file: string; parts: PianoParts };

installDom();
const folder: string = workerData.folder;
const { extractFromXml }: typeof import("#web/score-extraction.ts") =
  await import(path.join(folder, "extraction.js"));
const { unpackMxl }: typeof import("#web/effects/files.ts") = await import(
  path.join(folder, "files.js")
);

// Scores are read one at a time, since they share the window, and answered in the order they were asked for.
let queue = Promise.resolve();
parentPort?.on("message", (request: Request) => {
  queue = queue.then(() => extract(request));
});

async function extract({ file, parts }: Request) {
  try {
    const answer = JSON.stringify(
      await extractFromXml(readXml(file), parts),
      undefinedAsNull,
    );
    parentPort?.postMessage({ answer });
  } catch (error) {
    parentPort?.postMessage({ error: `${file}: ${String(error)}` });
  }
}

/** Writes an undefined value as null, so that its field stays in the JSON. The threads that read the JSON turn it back. */
function undefinedAsNull(_key: string, value: unknown): unknown {
  return value === undefined ? null : value;
}

function readXml(file: string): string {
  const bytes = fs.readFileSync(file);
  return file.toLowerCase().endsWith(".mxl")
    ? unpackMxl(new Uint8Array(bytes))
    : bytes.toString("utf8");
}

/**
 * Gives this thread the browser globals that the score extraction uses, taken from a jsdom window.
 * jsdom has no canvas, so text is measured by a stand-in. Text widths affect only the layout, never the steps or measures.
 */
function installDom() {
  const { window } = new JSDOM("<!doctype html><html><body></body></html>");
  const textMeasurer = {
    font: "",
    measureText: (text: string) => ({ width: text.length }),
  };
  window.HTMLCanvasElement.prototype.getContext = (() => textMeasurer) as never;
  for (const name of Object.getOwnPropertyNames(window)) {
    if (name in globalThis) continue;
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get: () => window[name as keyof typeof window],
    });
  }
}
