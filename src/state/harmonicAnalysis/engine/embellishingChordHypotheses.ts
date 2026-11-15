/**
 * Embellishing chords. A passing or neighbor dominant chord opens once the tonic after V⁴₃ or vii°⁶ is heard,
 * lasts as long as the embellishing chord, and closes when the numerals it rests on no longer allow it.
 * The tonic on either side may end or begin at it or go on through it, since the embellishing chord prolongs the tonic harmony.
 */

import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassHypotheses.ts";
import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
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
  const all = ofKinds(hypotheses, ["Chord", "EmbellishingChord", "Numeral"]);
  const numerals = all.flatMap((each) =>
    each.kind === "Numeral" && isLive(each) ? [each] : [],
  );
  const chordOf = (numeral: NumeralHypothesis) => {
    const chord = hypotheses.get(numeral.chordId);
    if (chord?.kind !== "Chord")
      throw new Error(`No chord hypothesis ${numeral.chordId}`);
    return chord;
  };
  const bassMidiOf = (chord: ChordHypothesis) =>
    bassNoteOf(heard, hypotheses, chord)?.midi;
  const tonics = numerals.filter((each) => each.harmonicFunction === "Tonic");
  const near = anchorsNear(
    numerals,
    changes,
    changedRanges(
      changes,
      hypotheses,
      (each) => each.kind === "Numeral" || each.kind === "Chord",
      heard.eventIndex,
    ),
  );
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const middle of numerals) {
    if (!near.has(middle.id)) continue;
    const chord = chordOf(middle);
    if (
      !isDominantOverSecondDegree(chord.chord, middle.numeral, chord.bassMember)
    )
      continue;
    const sameKey = tonics.filter(
      (each) => keyId(each.key) === keyId(middle.key),
    );
    for (const before of sameKey.filter((each) =>
      reachesTo(chordOf(each), chord.start),
    ))
      for (const after of sameKey.filter((each) =>
        isAfter(chordOf(each), chord),
      )) {
        const role = roleOf(
          [
            bassMidiOf(chordOf(before)),
            bassMidiOf(chord),
            bassMidiOf(chordOf(after)),
          ],
          chordOf(before).bassMember + chordOf(after).bassMember,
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
    all.flatMap((each) =>
      each.kind === "EmbellishingChord" &&
      (each.pattern === passingDominantChord ||
        each.pattern === neighborDominantChord)
        ? [each]
        : [],
    ),
    (each) => each.restsOn[1],
    near,
  );
}

/** Whether the tonic begins where the embellishing chord ends, or is the tonic before it going on through it. */
function isAfter(tonic: ChordHypothesis, chord: ChordHypothesis): boolean {
  return (
    chord.end !== undefined &&
    (tonic.start === chord.end || reachesTo(tonic, chord.end + 1))
  );
}

/** Whether the chord's span begins before the given event and reaches it, ending there or going on through it. */
function reachesTo(chord: ChordHypothesis, eventIndex: number): boolean {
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
    support: 1,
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
