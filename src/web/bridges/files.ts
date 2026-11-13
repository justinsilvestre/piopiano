import { strFromU8, unzipSync } from "fflate";
import { readDeclarations } from "#web/bridges/files-declarations.ts";
import type {
  Bridge,
  Emit,
  Incoming,
  Outgoing,
  PickedScore,
} from "#web/protocol.ts";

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
          await importScores(await pickFiles(SCORE_TYPES, true), emit);
          return true;
        case "files/pickBundle": {
          const [file] = await pickFiles(".json,application/json", false);
          if (file) emit({ tag: "files/bundle", text: await file.text() });
          return true;
        }
        case "files/download":
          download(message.name, message.text);
          return true;
        case "files/readDeclarations":
          emit({
            tag: "files/declarations",
            pieceId: message.pieceId,
            declarations: readDeclarations(message.musicXml),
          });
          return true;
        default:
          return false;
      }
    },
  };
}

/**
 * Reads picked files as MusicXML scores and emits the readable ones together, so that one pick adds its pieces at once.
 * Each file that cannot be read is reported afterwards.
 */
export async function importScores(files: File[], emit: Emit) {
  const scores: PickedScore[] = [];
  const rejections: Incoming[] = [];
  for (const file of files) {
    try {
      const musicXml = await readMusicXml(file);
      scores.push({
        name: file.name,
        musicXml,
        declarations: readDeclarations(musicXml),
      });
    } catch (error) {
      rejections.push({
        tag: "files/rejected",
        name: file.name,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }
  if (scores.length > 0) emit({ tag: "files/scores", files: scores });
  for (const rejection of rejections) emit(rejection);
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
