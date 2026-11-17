/** Reads the manifest of the TAVERN scores converted to MusicXML, which says which scores can be trusted for their theme. */

/** The sets, by folder name, whose score the manifest marks as not usable for the theme. */
export function themesNotUsable(manifest: string): ReadonlySet<string> {
  const [header = "", ...rows] = manifest
    .split(/\r?\n/)
    .filter((line) => line !== "");
  const columns = header.split("\t");
  const piece = columns.indexOf("piece");
  const usable = columns.indexOf("usable_for_theme");
  return new Set(
    rows
      .map((row) => row.split("\t"))
      .filter((cells) => cells[usable] !== "yes")
      .map((cells) => cells[piece] ?? ""),
  );
}
