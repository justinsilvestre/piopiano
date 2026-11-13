import { strFromU8, unzipSync } from "fflate";
import type { FileEffects, PickedFiles } from "#state/effects/fileEffects.ts";
import { readDeclarations } from "#web/effects/files-declarations.ts";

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
export function createFileEffects(): FileEffects {
  return {
    pickScores: async () => readScores(await pickFiles(SCORE_TYPES, true)),
    pickBundle: async () => {
      const [file] = await pickFiles(".json,application/json", false);
      return file?.text();
    },
    downloadFile: download,
    readDeclarations: async (musicXml) => readDeclarations(musicXml),
  };
}

/** Reads picked files as MusicXML scores, keeping the reason each file that cannot be read was turned down. */
export async function readScores(files: File[]): Promise<PickedFiles> {
  const scores: PickedFiles["scores"][number][] = [];
  const rejections: PickedFiles["rejections"][number][] = [];
  for (const file of files) {
    try {
      const musicXml = await readMusicXml(file);
      scores.push({
        name: file.name,
        musicXml,
        declared: readDeclarations(musicXml),
      });
    } catch (error) {
      rejections.push({
        name: file.name,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { scores, rejections };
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
