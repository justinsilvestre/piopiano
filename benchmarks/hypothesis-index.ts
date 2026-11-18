/**
 * Indexes of a snapshot's hypotheses, built once per hypotheses map and kept while the map is: by kind, by kind and event spanned,
 * and the Roman numerals of each chord. Every list keeps the map's order.
 */
import {
  type Hypothesis,
  isChordReading,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

type Hypotheses = ReadonlyMap<string, Hypothesis>;

/** A kind of hypothesis, or every hypothesis that reads a chord: a chord heard, or a chord held beneath others. */
type Kind = Hypothesis["kind"] | "ChordReading";

/** The hypotheses of one kind, and those spanning each event from 0 up to the last event any of them starts or ends at. */
type KindIndex = Readonly<{
  all: readonly Hypothesis[];
  byEvent: readonly (readonly Hypothesis[])[];
}>;

const NONE: readonly Hypothesis[] = [];

const kindIndexes = new WeakMap<Hypotheses, Map<Kind, KindIndex>>();
const numeralIndexes = new WeakMap<
  Hypotheses,
  ReadonlyMap<string, readonly NumeralHypothesis[]>
>();

/** The hypotheses of the kind whose spans include the event, whatever their status. */
export function ofKindAt(
  hypotheses: Hypotheses,
  kind: Kind,
  event: number,
): readonly Hypothesis[] {
  const { all, byEvent } = kindIndexOf(hypotheses, kind);
  if (Number.isInteger(event) && event >= 0 && event < byEvent.length)
    return byEvent[event] ?? NONE;
  return all.filter((each) => spansEvent(each, event));
}

/** The kind to index for the readings of a layer: a key, or any reading of a chord. */
export const readingKindOf = (layer: "Key" | "Chord") =>
  layer === "Key" ? "Key" : "ChordReading";

/** Every hypothesis of the kind. */
export function ofKind(hypotheses: Hypotheses, kind: Kind) {
  return kindIndexOf(hypotheses, kind).all;
}

/** The Roman numeral hypotheses of the chord. */
export function numeralsOf(hypotheses: Hypotheses, chordId: string) {
  let index = numeralIndexes.get(hypotheses);
  if (index === undefined) {
    index = numeralIndexOf(hypotheses);
    numeralIndexes.set(hypotheses, index);
  }
  return index.get(chordId) ?? [];
}

function kindIndexOf(hypotheses: Hypotheses, kind: Kind): KindIndex {
  let byKind = kindIndexes.get(hypotheses);
  if (byKind === undefined) {
    byKind = new Map();
    kindIndexes.set(hypotheses, byKind);
  }
  let index = byKind.get(kind);
  if (index === undefined) {
    index = builtKindIndex([...hypotheses.values()], kind);
    byKind.set(kind, index);
  }
  return index;
}

/** Puts each hypothesis in the list of every event it spans; an open span runs to the last event the index covers. */
function builtKindIndex(hypotheses: readonly Hypothesis[], kind: Kind) {
  const all = hypotheses.filter((each) =>
    kind === "ChordReading" ? isChordReading(each) : each.kind === kind,
  );
  const length = 1 + Math.max(-1, ...all.map((each) => each.end ?? each.start));
  const byEvent: Hypothesis[][] = Array.from({ length }, () => []);
  for (const each of all)
    for (let event = each.start; event < (each.end ?? length); event++)
      byEvent[event]?.push(each);
  return { all, byEvent } satisfies KindIndex;
}

function numeralIndexOf(hypotheses: Hypotheses) {
  const index = new Map<string, NumeralHypothesis[]>();
  for (const each of hypotheses.values())
    if (each.kind === "Numeral") {
      const numerals = index.get(each.chordId) ?? [];
      numerals.push(each);
      index.set(each.chordId, numerals);
    }
  return index;
}

const spansEvent = (hypothesis: Hypothesis, event: number) =>
  hypothesis.start <= event &&
  (hypothesis.end === undefined || event < hypothesis.end);
