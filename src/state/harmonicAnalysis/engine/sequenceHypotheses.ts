/**
 * Harmonic sequences. A sequence opens once four chords, each beginning where the one before ends, have roots that move as one of the
 * catalog's types does, and it goes on as further chords keep to the pattern. The longest such run from each chord is found
 * by working back from the latest chords, so the work grows with the number of chord successions, not with the number of paths through them.
 */

import type {
  ChordHypothesis,
  Hypothesis,
  SequenceHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  chainStartsNear,
  changedVersions,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  FEWEST_CHORDS,
  isStrict,
  rootStep,
  sequenceTypes,
  strictChromaticSequence,
} from "#state/harmonicAnalysis/patterns/sequence.ts";

type Entry = (typeof sequenceTypes)[number];

/**
 * The sequences from the chords whose runs may pass through or reach a chord that changed, and, closed, those they gave before and no longer give.
 * Those chords are found by going back from each change through the chords whose roots move as one of the types does.
 */
export function derivedSequences(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly SequenceHypothesis[] {
  const all = ofKinds(hypotheses, ["Chord", "Sequence"]);
  const chords = all.flatMap((each) =>
    each.kind === "Chord" && isLive(each) ? [each] : [],
  );
  const startingAt = groupedByEvent(chords, (each) => each.start);
  const endingAt = groupedByEvent(chords, (each) => each.end);
  const near = chainStartsNear(
    changedVersions(
      changes,
      hypotheses,
      (each): each is ChordHypothesis => each.kind === "Chord",
    ),
    (link) =>
      (endingAt.get(link.start) ?? []).filter((each) =>
        sequenceTypes.some((entry) => isStepOf(entry, each, link)),
      ),
    changes,
    chords.length,
  );
  const found = new Map<string, SequenceHypothesis>();
  for (const entry of sequenceTypes) {
    const longest = longestRuns(entry, startingAt);
    for (const chord of chords.filter((each) => near.has(each.id)))
      for (let phase = 0; phase < entry.rootSteps.length; phase++) {
        const run = longest(chord, phase);
        if (run.length < FEWEST_CHORDS) continue;
        const strict = strictPart(run, Math.max(2, entry.rootSteps.length));
        for (const hypothesis of [
          opened(entry, run),
          ...(strict.length >= FEWEST_CHORDS
            ? [opened(entry, strict, strictChromaticSequence)]
            : []),
        ]) {
          const known = found.get(hypothesis.id);
          if (
            known === undefined ||
            known.restsOn.length < hypothesis.restsOn.length
          )
            found.set(hypothesis.id, hypothesis);
        }
      }
  }
  return rebuiltFrom(
    found,
    all.flatMap((each) => (each.kind === "Sequence" ? [each] : [])),
    (each) => each.restsOn[0],
    near,
  );
}

/** Whether a run of the type can go from the first chord to the second, at some place in its cycle. */
function isStepOf(
  entry: Entry,
  first: ChordHypothesis,
  second: ChordHypothesis,
): boolean {
  const isAdmitted = (chord: ChordHypothesis) =>
    entry.admits?.(chord.chord, chord.bassMember) ?? true;
  return (
    isAdmitted(first) &&
    isAdmitted(second) &&
    chordId(first.chord) !== chordId(second.chord) &&
    entry.rootSteps.includes(rootStep(first.chord, second.chord))
  );
}

function groupedByEvent(
  chords: readonly ChordHypothesis[],
  eventOf: (chord: ChordHypothesis) => number | undefined,
): ReadonlyMap<number, readonly ChordHypothesis[]> {
  const groups = new Map<number, ChordHypothesis[]>();
  for (const chord of chords) {
    const event = eventOf(chord);
    if (event !== undefined)
      groups.set(event, [...(groups.get(event) ?? []), chord]);
  }
  return groups;
}

/** The longest run of chords from a given chord that keeps to the type's root motion, starting at a given place in its cycle. */
function longestRuns(
  entry: Entry,
  startingAt: ReadonlyMap<number, readonly ChordHypothesis[]>,
): (chord: ChordHypothesis, phase: number) => readonly ChordHypothesis[] {
  const known = new Map<string, readonly ChordHypothesis[]>();
  const isAdmitted = (chord: ChordHypothesis) =>
    entry.admits?.(chord.chord, chord.bassMember) ?? true;
  const longest = (
    chord: ChordHypothesis,
    phase: number,
  ): readonly ChordHypothesis[] => {
    const id = `${chord.id}#${phase}`;
    const memo = known.get(id);
    if (memo !== undefined) return memo;
    let best: readonly ChordHypothesis[] = [chord];
    if (isAdmitted(chord) && chord.end !== undefined)
      for (const next of startingAt.get(chord.end) ?? []) {
        if (
          !isAdmitted(next) ||
          chordId(next.chord) === chordId(chord.chord) ||
          rootStep(chord.chord, next.chord) !== entry.rootSteps[phase]
        )
          continue;
        const rest = longest(next, (phase + 1) % entry.rootSteps.length);
        if (rest.length + 1 > best.length) best = [chord, ...rest];
      }
    known.set(id, isAdmitted(chord) ? best : []);
    return known.get(id) ?? [];
  };
  return longest;
}

/** The longest part of the run, from its start, that is transposed strictly. */
function strictPart(
  run: readonly ChordHypothesis[],
  segmentLength: number,
): readonly ChordHypothesis[] {
  for (let length = run.length; length >= FEWEST_CHORDS; length--) {
    const part = run.slice(0, length);
    if (
      isStrict(
        part.map((each) => each.chord),
        segmentLength,
      )
    )
      return part;
  }
  return [];
}

function opened(
  entry: Entry,
  run: readonly ChordHypothesis[],
  strict?: Pattern,
): SequenceHypothesis {
  const [first] = run as readonly [ChordHypothesis];
  const last = run.at(-1) as ChordHypothesis;
  return {
    kind: "Sequence",
    id: `sequence:${strict === undefined ? entry.id : `${entry.id}:strict`}:${first.id}`,
    layer: "Phrase",
    label:
      strict === undefined ? entry.name : `${entry.name}, strict chromatic`,
    claim: `The chords from ${first.label} to ${last.label} repeat a pattern of root motion, each segment a transposition of the one before.`,
    pattern: strict ?? entry,
    start: first.start,
    end: last.end,
    status: last.end === undefined ? "Open" : "Ended",
    support: 1,
    restsOn: run.map((each) => each.id),
    reasons: [
      {
        condition: `${run.length} chords follow one another with roots moving as the pattern does, the segment repeated at least once.`,
        isMet: true,
        noteIds: [],
      },
    ],
    sequenceId: entry.id,
  };
}
