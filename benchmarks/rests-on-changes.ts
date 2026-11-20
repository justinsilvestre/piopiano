/** How the table of which kinds of hypothesis rest on which differs between a saved table and a new one. */
import type { RestsOnTable } from "./rests-on.ts";

/** A kind whose grounds differ: those it gained and lost, and whether the kind itself appeared or disappeared. */
export type RestsOnChange = Readonly<{
  kind: string;
  gained: readonly string[];
  lost: readonly string[];
  presence?: "Appeared" | "Disappeared";
}>;

/** The kinds whose grounds differ between the saved table and the current one, in alphabetical order. */
export function restsOnChangesOf(
  saved: RestsOnTable,
  current: RestsOnTable,
): readonly RestsOnChange[] {
  const kinds = [
    ...new Set([...Object.keys(saved), ...Object.keys(current)]),
  ].sort();
  return kinds.flatMap((kind) => {
    const before = saved[kind];
    const after = current[kind];
    const gained = without(after ?? [], before ?? []);
    const lost = without(before ?? [], after ?? []);
    const presence =
      before === undefined
        ? "Appeared"
        : after === undefined
          ? "Disappeared"
          : undefined;
    if (presence === undefined && gained.length === 0 && lost.length === 0)
      return [];
    return [{ kind, gained, lost, ...(presence && { presence }) }];
  });
}

/** One line for each change, such as "Cadence: gained Phrase". */
export function restsOnChangeLines(
  changes: readonly RestsOnChange[],
): readonly string[] {
  return changes.map(({ kind, gained, lost, presence }) => {
    const appeared =
      gained.length === 0 ? "appeared, resting on nothing" : "appeared";
    const parts = [
      ...(presence === "Appeared" ? [appeared] : []),
      ...(presence === "Disappeared" ? ["disappeared"] : []),
      ...(gained.length > 0 ? [`gained ${gained.join(", ")}`] : []),
      ...(lost.length > 0 ? [`lost ${lost.join(", ")}`] : []),
    ];
    return `${kind}: ${parts.join("; ")}`;
  });
}

function without(
  kinds: readonly string[],
  others: readonly string[],
): readonly string[] {
  return kinds.filter((each) => !others.includes(each));
}
