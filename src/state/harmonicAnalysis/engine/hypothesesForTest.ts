/** Hypotheses written out for tests of the engine's bookkeeping, where only their ids, spans, statuses, and what they rest on matter. */

import type {
  BassHypothesis,
  ChordHypothesis,
  KeyHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { entryOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { tonicFunction } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import { majorKey } from "#state/harmonicAnalysis/patterns/key.ts";
import { bass } from "#state/harmonicAnalysis/patterns/voice.ts";

/** A hypothesis of C major with the given id and span, resting on the given ids. */
export function keyForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): KeyHypothesis {
  return {
    kind: "Key",
    id,
    layer: "Key",
    label: "C",
    claim: "In C major.",
    pattern: majorKey,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
    confirmedBy: undefined,
  };
}

/** A hypothesis that a chord is I in C major, with the given id and span, resting on the given ids. */
export function numeralForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): NumeralHypothesis {
  return {
    kind: "Numeral",
    id,
    layer: "Function",
    label: "I",
    claim: "The chord is I in C major.",
    pattern: tonicFunction,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    numeral: { kind: "Diatonic", degree: 1, text: "I" },
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
    chordId: restsOn[0] ?? "",
    harmonicFunction: "Tonic",
  };
}

/** A C-major chord in root position with the given id and span, resting on the given ids. */
export function chordForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): ChordHypothesis {
  return {
    kind: "Chord",
    id,
    layer: "Harmony",
    label: "C",
    claim: "A C-major triad.",
    pattern: entryOf("Major"),
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    chord: chord("C"),
    bassMember: 0,
    memberIds: [],
    pending: [],
    doubts: [],
  };
}

/** A hypothesis that the note with id 0 is the bass, with the given id and span. */
export function bassForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
): BassHypothesis {
  return {
    kind: "Bass",
    id,
    layer: "Voice",
    label: "C3",
    claim: "C3 is the bass.",
    pattern: bass,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn: [],
    reasons: [],
    noteId: 0,
  };
}
