/**
 * Cadential six-fours. One opens on the tonic triad in second inversion, and is confirmed once V or V⁷ in root position follows
 * over the same bass note, in any octave, its fit then also saying whether the six-four fell on the stronger beat.
 * Once confirmed it lasts through that dominant, since the two chords together have a dominant function (Kostka, Payne & Almén, p. 135).
 * It closes if anything else follows.
 */

import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassHypotheses.ts";
import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { numeralsOverChordsMeeting } from "#state/harmonicAnalysis/engine/placeLookup.ts";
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
  eventOf,
  type Heard,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  cadentialSixFour,
  embellishingChordConditions,
  isRootPositionDominant,
  isTonicSixFour,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

export function derivedCadentialSixFours(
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
  const chordOf = (numeral: NumeralHypothesis) =>
    hypotheses.get(numeral.chordId) as ChordHypothesis;
  const bassOf = (chord: ChordHypothesis) =>
    bassNoteOf(heard, hypotheses, chord)?.pitchClass;
  const weightAt = (eventIndex: number) =>
    eventOf(heard, eventIndex)?.metricWeight ?? 0;
  const isNear = anchorsNear(numerals, changes, ranges);
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const sixFour of numerals) {
    if (!isNear.has(sixFour.id)) continue;
    const chord = chordOf(sixFour);
    if (!isTonicSixFour(chord.chord, sixFour.numeral, chord.bassMember))
      continue;
    const end = chord.end;
    if (end === undefined) {
      const hypothesis = opened(sixFour, chord, []);
      found.set(hypothesis.id, hypothesis);
      continue;
    }
    // The dominant after it may have settled, so it is looked up by place.
    const resolutions = numeralsOverChordsMeeting(hypotheses, end, end).filter(
      (each) => {
        const next = chordOf(each);
        return (
          keyId(each.key) === keyId(sixFour.key) &&
          next.start === end &&
          isRootPositionDominant(next.chord, each.numeral, next.bassMember) &&
          bassOf(next) === bassOf(chord)
        );
      },
    );
    if (resolutions.length === 0) continue;
    const confirmed = opened(
      sixFour,
      chord,
      resolutions.map((each) => each.id),
      weightAt(chord.start) > weightAt(end),
    );
    const dominants = resolutions.map(chordOf);
    const isGoingOn = dominants.some((each) => each.end === undefined);
    found.set(confirmed.id, {
      ...confirmed,
      end: isGoingOn
        ? undefined
        : Math.max(...dominants.map((each) => each.end ?? end)),
      status: isGoingOn ? "Open" : "Ended",
    });
  }
  return rebuiltFrom(
    found,
    ofKinds(hypotheses, ["EmbellishingChord"]).flatMap((each) =>
      each.kind === "EmbellishingChord" && each.role === "Cadential"
        ? [each]
        : [],
    ),
    (each) => each.restsOn[0],
    isNear,
  );
}

/** The id of the reading of the tonic six-four with the given Roman numeral as a cadential six-four. */
export function cadentialSixFourId(numeralId: string): string {
  return `embellishing:${numeralId}:Cadential`;
}

/** The six-four as heard so far: before its resolution, only the sonority's condition is known. */
function opened(
  sixFour: NumeralHypothesis,
  chord: ChordHypothesis,
  resolutionIds: readonly string[],
  isAccented?: boolean,
): EmbellishingChordHypothesis {
  const isResolved = resolutionIds.length > 0;
  const reasons: readonly Reason[] = [
    {
      condition: embellishingChordConditions.sixFour,
      isMet: true,
      noteIds: [],
      via: sixFour.id,
    },
    ...(isResolved
      ? [
          {
            condition: embellishingChordConditions.sixFourResolves,
            isMet: true,
            noteIds: [],
          },
          {
            condition: embellishingChordConditions.sixFourAccented,
            isMet: isAccented === true,
            noteIds: [],
          },
        ]
      : []),
  ];
  const met = reasons.filter((each) => each.isMet).length;
  const key = keyName(sixFour.key);
  return {
    kind: "EmbellishingChord",
    id: cadentialSixFourId(sixFour.id),
    layer: "Function",
    label: "Cad⁶₄",
    claim: `In ${key}, the six-four embellishes the V that follows it: its sixth and fourth are accented notes that resolve down to V's third and fifth.`,
    pattern: cadentialSixFour,
    start: chord.start,
    end: chord.end,
    status: !isLive(chord) ? "Closed" : chord.status,
    fit: met / 3,
    restsOn: [sixFour.id, ...resolutionIds],
    reasons,
    role: "Cadential",
    key: sixFour.key,
  };
}
