/**
 * Where a changed place arose: what became of the readings it rests on, in the layers it rests on, over the same music in the same piece.
 */
import type { MeasuredLayer } from "./layer-grounds.ts";
import type { PlaceChange } from "./place-changes.ts";
import { isBetter, isWorse } from "./reading-change.ts";

/**
 * `Worse`: a reading it rests on was lost or weakened there too. `Unchanged`: the readings it rests on stand as before in hindsight.
 * `Better`: a reading it rests on was gained or strengthened there. `Nothing`: its layer rests on no layer the benchmark measures.
 * `Unknown`: the summaries cannot say, for the reason given.
 * `changes` names the changed readings concerned.
 */
export type Grounds =
  | Readonly<{
      kind: "Worse" | "Unchanged" | "Better";
      changes: readonly PlaceChange[];
    }>
  | Readonly<{ kind: "Nothing" }>
  | Readonly<{ kind: "Unknown"; why: string }>;

export function groundsOf(
  place: PlaceChange,
  changes: readonly PlaceChange[],
  grounds:
    | Readonly<Record<MeasuredLayer, readonly MeasuredLayer[]>>
    | undefined,
): Grounds {
  if (grounds === undefined)
    return {
      kind: "Unknown",
      why: "neither summary records what the engine's readings rest on",
    };
  if (grounds[place.layer].length === 0) return { kind: "Nothing" };
  const window = place.window;
  if (window === undefined)
    return {
      kind: "Unknown",
      why: "the summary gives no time for the cadence",
    };
  const concerned = changes.filter(
    (each) =>
      each.piece === place.piece &&
      grounds[place.layer].includes(each.layer) &&
      each.window !== undefined &&
      each.window[0] < window[1] &&
      window[0] < each.window[1],
  );
  const worse = concerned.filter((each) => isWorse(each.change));
  if (worse.length > 0) return { kind: "Worse", changes: worse };
  const better = concerned.filter((each) => isBetter(each.change));
  if (better.length > 0) return { kind: "Better", changes: better };
  return { kind: "Unchanged", changes: concerned };
}
