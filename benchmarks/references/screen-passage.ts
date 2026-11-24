/**
 * Where the analysis screen opens a piece of the reference set, for looking at a place in development:
 * the name a prepared passage is kept under, the address that opens it at a measure and beat, and the command that prepares it.
 */
import fs from "node:fs";
import path from "node:path";

/** The folder prepared passages are written to, which the development server serves and git ignores. */
export const PASSAGES_FOLDER = path.join(
  import.meta.dirname,
  "..",
  "..",
  ".cache",
  "analysis-passages",
);

/** The name a piece's prepared passage is kept under, with the measure it runs to where it stops early. */
export function passageNameOf(pieceName: string, until?: number): string {
  const name = pieceName.replaceAll(/[^\w.-]+/g, "_");
  return until === undefined ? name : `${name}-m${until}`;
}

/** The path on the development server that opens the passage at a place written as "m2 b1". */
export function screenAddressOf(passage: string, place: string): string {
  const [, measure, beat] = /^m(\d+) b([\d.]+)/.exec(place) ?? [];
  const at =
    measure === undefined ? "" : `&measure=${measure}&beat=${beat ?? 1}`;
  return `/analysis?passage=${encodeURIComponent(passage)}${at}`;
}

/** The command that prepares the piece's passage for the screen. */
export function prepareCommandOf(pieceName: string): string {
  return `npm run analysis:passage -- <Corpus folder> "${pieceName}"`;
}

/** Whether the piece's whole passage, as the benchmark analyses it, has been prepared. */
export function isPrepared(pieceName: string): boolean {
  return fs.existsSync(
    path.join(PASSAGES_FOLDER, `${passageNameOf(pieceName)}.json`),
  );
}

/** How a piece's report reaches the analysis screen: by the address of each place, where the passage has been prepared, or by the command that prepares it. */
export type ScreenLink =
  | Readonly<{ kind: "Prepared"; passage: string }>
  | Readonly<{ kind: "Unprepared"; command: string }>;

/** How the named piece's report reaches the screen, given whether its passage has been prepared. */
export function screenLinkOf(pieceName: string, prepared: boolean): ScreenLink {
  return prepared
    ? { kind: "Prepared", passage: passageNameOf(pieceName) }
    : { kind: "Unprepared", command: prepareCommandOf(pieceName) };
}

/** What a place's line in the report adds to open it on the screen: its address, where the passage has been prepared. */
export function screenSuffixOf(link: ScreenLink, place: string): string {
  return link.kind === "Prepared"
    ? ` On the screen: \`${screenAddressOf(link.passage, place)}\`.`
    : "";
}

/** The sentence that introduces the places, saying how to open them on the analysis screen of the development server. */
export function screenSentenceOf(link: ScreenLink): string {
  return link.kind === "Prepared"
    ? "Each place opens on the analysis screen of the development server at the address given."
    : `To open these places on the analysis screen, prepare the passage with \`${link.command}\` and run the benchmark again.`;
}
