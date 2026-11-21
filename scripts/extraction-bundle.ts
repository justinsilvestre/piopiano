/**
 * Bundles the app's score extraction for Node, and reads scores with it on threads of their own.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "vite";
import { startThreadPool, type ThreadPool } from "./thread-pool.ts";

const root = path.resolve(import.meta.dirname, "..");
const threadScript = new URL("./extraction-thread.ts", import.meta.url);

/** The bundled extraction code, and a hash of everything that decides what it extracts from a score. */
export type ExtractionBundle = { folder: string; codeHash: string };

/** A file's name and text, as hashed for the extraction's code hash. */
export type NamedText = { name: string; text: string };

/**
 * Bundles the extraction modules with Vite, as for the app itself, so that their imports resolve as they do there.
 * Its code hash covers the bundle, which holds only the app's modules that the extraction imports and the
 * dependencies they use, along with the jsdom version and the code that runs the bundle on a thread.
 */
export async function buildExtractionBundle(
  scratch: string,
): Promise<ExtractionBundle> {
  const folder = path.join(scratch, "extraction");
  await build({
    configFile: false,
    root,
    logLevel: "warn",
    publicDir: false,
    build: {
      outDir: folder,
      emptyOutDir: true,
      lib: {
        entry: {
          extraction: "src/web/score-extraction.ts",
          files: "src/web/effects/files.ts",
        },
        formats: ["es"],
      },
    },
  });
  const bundled = fs.readdirSync(folder).map((name) => ({
    name,
    text: fs.readFileSync(path.join(folder, name), "utf8"),
  }));
  const runner = [threadScript.pathname, jsdomPackage()].map((file) => ({
    name: path.basename(file),
    text: fs.readFileSync(file, "utf8"),
  }));
  return { folder, codeHash: hashCode([...bundled, ...runner]) };
}

/**
 * Hashes the files in order of their names. Lines that only name the module the code below them came from are
 * left out, since that path depends on where the dependencies are installed.
 */
export function hashCode(files: NamedText[]): string {
  const hash = createHash("sha256");
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name)))
    hash
      .update(`${file.name}\n`)
      .update(file.text.replace(/^\/\/ \S+\.[cm]?[jt]s$/gm, ""));
  return hash.digest("hex");
}

/**
 * Starts threads that each read scores with the bundle, under a jsdom window of their own.
 * Each request `{ file, parts }` is answered with the score's steps and measures as JSON text.
 * By default it uses half the processor's cores, up to four, since other workers run alongside it and more
 * threads have not yet been shown to read scores faster.
 */
export function startExtractionThreads(
  bundle: ExtractionBundle,
  threadCount = Math.max(
    1,
    Math.min(4, Math.floor(os.availableParallelism() / 2)),
  ),
): ThreadPool<string> {
  return startThreadPool(
    threadScript,
    { workerData: { folder: bundle.folder } },
    threadCount,
  );
}

function jsdomPackage() {
  return path.join(root, "node_modules", "jsdom", "package.json");
}
