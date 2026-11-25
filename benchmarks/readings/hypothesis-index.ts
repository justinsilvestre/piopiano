/**
 * Indexes of a snapshot's hypotheses, built once per hypotheses map and kept while the map is: by kind, by kind and event spanned,
 * and the Roman numerals of each chord. Every list keeps the map's order.
 */

import { MapAsOf } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
import {
  type Hypothesis,
  isChordReading,
  isLive,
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

/** The test for each kind, kept as one function per kind so that a record can keep what passes it (see `versionedMap.ts`). */
const kindTests = new Map<Kind, (hypothesis: Hypothesis) => boolean>();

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
  return all.filter((each) =>
    spansEvent(each, spanEndOf(hypotheses, each), event),
  );
}

/** The kind to index for the readings of a layer: a key, or any reading of a chord. */
export const readingKindOf = (layer: "Key" | "Chord") =>
  layer === "Key" ? "Key" : "ChordReading";

/** The hypotheses that pass the test, in the map's order, read from only the hypotheses that ever passed it where the map is a view of the engine's record. */
export function hypothesesPassing<Kind extends Hypothesis>(
  hypotheses: Hypotheses,
  test: (hypothesis: Hypothesis) => hypothesis is Kind,
): readonly Kind[];
export function hypothesesPassing(
  hypotheses: Hypotheses,
  test: (hypothesis: Hypothesis) => boolean,
): readonly Hypothesis[];
export function hypothesesPassing(
  hypotheses: Hypotheses,
  test: (hypothesis: Hypothesis) => boolean,
): readonly Hypothesis[] {
  return hypotheses instanceof MapAsOf
    ? [...(hypotheses as MapAsOf<Hypothesis>).valuesPassing(test)]
    : [...hypotheses.values()].filter(test);
}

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
    index = builtKindIndex(hypotheses, kind);
    byKind.set(kind, index);
  }
  return index;
}

/**
 * The event a hypothesis's span ends at. The engine closes some hypotheses that were still open without giving them an end;
 * where the map is a view of the engine's record, such a span ends at the event at which the hypothesis stopped being live.
 */
export function spanEndOf(
  hypotheses: Hypotheses,
  hypothesis: Hypothesis,
): number | undefined {
  if (hypothesis.end !== undefined || hypothesis.status !== "Closed")
    return hypothesis.end;
  if (!(hypotheses instanceof MapAsOf)) return undefined;
  const history = (hypotheses as MapAsOf<Hypothesis>).history(hypothesis.id);
  let notLiveSince = history.length;
  while (notLiveSince > 0 && !isLiveValue(history[notLiveSince - 1]?.[1]))
    notLiveSince--;
  return history[notLiveSince]?.[0];
}

const isLiveValue = (hypothesis: Hypothesis | undefined) =>
  hypothesis !== undefined && isLive(hypothesis);

/** Puts each hypothesis in the list of every event it spans; an open span runs to the last event the index covers. */
function builtKindIndex(hypotheses: Hypotheses, kind: Kind) {
  const all = hypothesesPassing(hypotheses, kindTestOf(kind));
  const ends = all.map((each) => spanEndOf(hypotheses, each));
  const length =
    1 + Math.max(-1, ...all.map((each, at) => ends[at] ?? each.start));
  const byEvent: Hypothesis[][] = Array.from({ length }, () => []);
  all.forEach((each, at) => {
    for (let event = each.start; event < (ends[at] ?? length); event++)
      byEvent[event]?.push(each);
  });
  return { all, byEvent } satisfies KindIndex;
}

function kindTestOf(kind: Kind): (hypothesis: Hypothesis) => boolean {
  const known = kindTests.get(kind);
  if (known !== undefined) return known;
  const test = (each: Hypothesis) =>
    kind === "ChordReading" ? isChordReading(each) : each.kind === kind;
  kindTests.set(kind, test);
  return test;
}

const isNumeral = (each: Hypothesis): each is NumeralHypothesis =>
  each.kind === "Numeral";

function numeralIndexOf(hypotheses: Hypotheses) {
  const index = new Map<string, NumeralHypothesis[]>();
  for (const each of hypothesesPassing(hypotheses, isNumeral)) {
    const numerals = index.get(each.chordId) ?? [];
    numerals.push(each);
    index.set(each.chordId, numerals);
  }
  return index;
}

const spansEvent = (
  hypothesis: Hypothesis,
  end: number | undefined,
  event: number,
) => hypothesis.start <= event && (end === undefined || event < end);
