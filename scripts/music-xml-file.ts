/** Reads a score file as MusicXML text, without a browser's document parser. */
import fs from "node:fs";
import { strFromU8, unzipSync } from "fflate";

/** The score's MusicXML, taken out of a compressed .mxl archive by the root file its container names. */
export function readMusicXmlFile(file: string): string {
  if (!file.toLowerCase().endsWith(".mxl"))
    return fs.readFileSync(file, "utf8");
  const entries = unzipSync(new Uint8Array(fs.readFileSync(file)));
  const container = entries["META-INF/container.xml"];
  const root =
    container && /full-path="([^"]+)"/.exec(strFromU8(container))?.[1];
  const score = entries[root ?? ""];
  if (score === undefined) throw new Error(`No score found in ${file}.`);
  return strFromU8(score);
}
