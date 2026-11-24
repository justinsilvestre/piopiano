/**
 * Embellishing chords. A passing or neighbor dominant chord opens once the tonic after V⁴₃ or vii°⁶ is heard,
 * lasts as long as the embellishing chord, and closes when the numerals it rests on no longer allow it.
 * The tonic on either side may end or begin at it or go on through it, since the embellishing chord prolongs the tonic harmony.
 */

import { numeralsOverChordsMeeting } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { bassNoteOf } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  near,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type ChordRole,
  embellishingChordConditions,
  isDominantOverSecondDegree,
  neighborDominantChord,
  passingDominantChord,
  roleOfBass,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

/** Every embellishing chord the numerals give now, and every earlier one they no longer give, closed. */
export function derivedEmbellishingChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly EmbellishingChordHypothesis[] {
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) => each.kind === "Numeral" || each.kind === "Chord",
    heard.eventIndex,
  );
  const numerals = near(hypotheses, ["Numeral"], ranges.merged, 1).flatMap(
    (each) => (each.kind === "Numeral" && isLive(each) ? [each] : []),
  );
  const chordOf = (numeral: NumeralHypothesis) => {
    const chord = hypotheses.get(numeral.chordId);
    if (chord?.kind !== "Chord")
      throw new Error(`No chord hypothesis ${numeral.chordId}`);
    return chord;
  };
  const bassMidiOf = (numeral: NumeralHypothesis, event: number) =>
    bassNoteOf(heard, chordOf(numeral), event)?.midi;
  // The tonics around an embellishing chord may have settled, so they are looked up by place.
  const tonicsMeeting = (from: number, to: number, key: NumeralHypothesis) =>
    numeralsOverChordsMeeting(hypotheses, from, to).filter(
      (each) =>
        each.harmonicFunction === "Tonic" && keyId(each.key) === keyId(key.key),
    );
  const isNear = anchorsNear(numerals, changes, ranges);
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const middle of numerals) {
    if (!isNear.has(middle.id)) continue;
    const chord = chordOf(middle);
    if (
      middle.start > chord.start ||
      middle.end !== chord.end ||
      !isDominantOverSecondDegree(
        chord.chord,
        middle.numeral,
        middle.bassMember,
      )
    )
      continue;
    const afterEnd = (chord.end ?? chord.start) + 1;
    for (const before of tonicsMeeting(chord.start, chord.start, middle).filter(
      (each) => reachesTo(each, chord.start),
    ))
      for (const after of tonicsMeeting(afterEnd - 1, afterEnd, middle).filter(
        (each) => isAfter(each, chord),
      )) {
        const role = roleOf(
          [
            bassMidiOf(before, chord.start - 1),
            bassMidiOf(middle, chord.start),
            bassMidiOf(after, Math.max(after.start, chord.end ?? chord.start)),
          ],
          before.bassMember + after.bassMember,
        );
        if (role === undefined) continue;
        const hypothesis = opened(middle, role, [
          before.id,
          middle.id,
          after.id,
        ]);
        found.set(hypothesis.id, hypothesis);
      }
  }
  return rebuiltFrom(
    found,
    ofKinds(hypotheses, ["EmbellishingChord"]).flatMap((each) =>
      each.kind === "EmbellishingChord" &&
      (each.pattern === passingDominantChord ||
        each.pattern === neighborDominantChord)
        ? [each]
        : [],
    ),
    (each) => each.restsOn[1],
    isNear,
  );
}

/** A stretch of the music a hypothesis spans. */
type Span = Readonly<{ start: number; end: number | undefined }>;

/** Whether the tonic begins where the embellishing chord ends, or is the tonic before it going on through it. */
function isAfter(tonic: Span, chord: ChordHypothesis): boolean {
  return (
    chord.end !== undefined &&
    (tonic.start === chord.end || reachesTo(tonic, chord.end + 1))
  );
}

/** Whether the span begins before the given event and reaches it, ending there or going on through it. */
function reachesTo(chord: Span, eventIndex: number): boolean {
  return (
    chord.start < eventIndex &&
    (chord.end === undefined || chord.end >= eventIndex)
  );
}

/**
 * The role the basses give the middle chord. A passing chord goes from I to I⁶ or back, so the members in the bass of the chords on
 * each side add up to 1; a neighbor chord returns to I, so they add up to 0.
 */
function roleOf(
  basses: readonly (number | undefined)[],
  bassMembersOnEachSide: number,
): ChordRole | undefined {
  const [before, middle, after] = basses;
  if (before === undefined || middle === undefined || after === undefined)
    return undefined;
  const role = roleOfBass(before, middle, after);
  const expected = role === "Passing" ? 1 : 0;
  return role !== undefined && bassMembersOnEachSide === expected
    ? role
    : undefined;
}

function opened(
  middle: NumeralHypothesis,
  role: ChordRole,
  restsOn: readonly string[],
): EmbellishingChordHypothesis {
  const key = keyName(middle.key);
  const numeral = middle.numeral.text;
  return {
    kind: "EmbellishingChord",
    id: `embellishing:${middle.id}:${role}`,
    layer: "Function",
    label: role === "Passing" ? `${numeral} passing` : `${numeral} neighbor`,
    claim:
      role === "Passing"
        ? `In ${key}, ${numeral} passes between the tonic and its first inversion, embellishing the tonic.`
        : `In ${key}, ${numeral} leaves the tonic and returns to it, embellishing the tonic.`,
    pattern: role === "Passing" ? passingDominantChord : neighborDominantChord,
    start: middle.start,
    end: middle.end,
    status: middle.status,
    fit: 1,
    restsOn,
    reasons: [
      {
        condition: embellishingChordConditions.chords,
        isMet: true,
        noteIds: [],
        via: middle.id,
      },
      {
        condition:
          role === "Passing"
            ? embellishingChordConditions.passingBass
            : embellishingChordConditions.neighborBass,
        isMet: true,
        noteIds: [],
      },
    ],
    role,
    key: middle.key,
  };
}
