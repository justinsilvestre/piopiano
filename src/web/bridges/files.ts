import { strFromU8, unzipSync } from "fflate";
import type { Bridge, Emit, Outgoing, PickedScore } from "../protocol";

/**
 * The file types offered when adding pieces. The registered MusicXML media types are listed alongside the extensions
 * because some pickers, such as those in iOS web views, filter by type rather than by extension.
 */
const SCORE_TYPES = [
  ".musicxml",
  ".xml",
  ".mxl",
  "application/vnd.recordare.musicxml+xml",
  "application/vnd.recordare.musicxml",
  "application/xml",
  "text/xml",
].join(",");

/** Opens file pickers, reads MusicXML (including compressed .mxl), and offers downloads. */
export function createFilesBridge(emit: Emit): Bridge {
  return {
    async handle(message: Outgoing) {
      switch (message.tag) {
        case "files/pickScores":
          for (const file of await pickFiles(SCORE_TYPES, true))
            await importScore(file, emit);
          return true;
        case "files/pickBundle": {
          const [file] = await pickFiles(".json,application/json", false);
          if (file) emit({ tag: "files/bundle", text: await file.text() });
          return true;
        }
        case "files/download":
          download(message.name, message.text);
          return true;
        default:
          return false;
      }
    },
  };
}

async function importScore(file: File, emit: Emit) {
  try {
    const musicXml = await readMusicXml(file);
    const metadata = parseScoreMetadata(musicXml);
    emit({
      tag: "files/scores",
      files: [{ name: file.name, musicXml, ...metadata }],
    });
  } catch (error) {
    emit({
      tag: "files/rejected",
      name: file.name,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

async function readMusicXml(file: File): Promise<string> {
  const text = file.name.toLowerCase().endsWith(".mxl")
    ? unpackMxl(new Uint8Array(await file.arrayBuffer()))
    : await file.text();
  if (!isMusicXml(text)) throw new Error("the file is not a MusicXML score");
  return text;
}

/** Finds the score inside a compressed MusicXML archive, following its container manifest. */
export function unpackMxl(bytes: Uint8Array): string {
  const entries = unzipSync(bytes);
  const container = entries["META-INF/container.xml"];
  const declared = container ? rootFilePath(strFromU8(container)) : null;
  const path =
    declared && entries[declared]
      ? declared
      : Object.keys(entries).find(
          (name) =>
            !name.startsWith("META-INF/") && /\.(musicxml|xml)$/i.test(name),
        );
  const entry = path ? entries[path] : undefined;
  if (!entry) throw new Error("the archive holds no MusicXML file");
  return strFromU8(entry);
}

function rootFilePath(containerXml: string): string | null {
  const doc = new DOMParser().parseFromString(containerXml, "application/xml");
  return doc.querySelector("rootfile")?.getAttribute("full-path") ?? null;
}

export function isMusicXml(text: string): boolean {
  const root = new DOMParser().parseFromString(
    text,
    "application/xml",
  ).documentElement;
  return (
    root.nodeName === "score-partwise" || root.nodeName === "score-timewise"
  );
}

/** Reads the title and composer a MusicXML file declares, each empty when absent. */
export function parseScoreMetadata(
  musicXml: string,
): Pick<PickedScore, "title" | "composer"> {
  const doc = new DOMParser().parseFromString(musicXml, "application/xml");
  const text = (selector: string) =>
    doc.querySelector(selector)?.textContent?.trim() ?? "";
  const title = text("work > work-title") || text("movement-title");
  const composer = text('identification > creator[type="composer"]');
  return { title, composer };
}

function pickFiles(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = "none";
    input.addEventListener("change", () => {
      resolve([...(input.files ?? [])]);
      input.remove();
    });
    input.addEventListener("cancel", () => {
      resolve([]);
      input.remove();
    });
    document.body.append(input);
    input.click();
  });
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
