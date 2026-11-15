/**
 * Cadential six-fours. One opens on the tonic triad in second inversion, and is confirmed once V or V⁷ in root position follows
 * over the same bass, its support then also saying whether the six-four fell on the stronger beat.
 * It closes if anything else follows.
 */

import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  eventOf,
  type Heard,
  soundingAt,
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
): readonly EmbellishingChordHypothesis[] {
  const all = [...hypotheses.values()];
  const numerals = all.flatMap((each) =>
    each.kind === "Numeral" && isLive(each) ? [each] : [],
  );
  const chordOf = (numeral: NumeralHypothesis) =>
    hypotheses.get(numeral.chordId) as ChordHypothesis;
  const bassAt = (eventIndex: number) =>
    soundingAt(heard, eventIndex).at(-1)?.midi;
  const weightAt = (eventIndex: number) =>
    eventOf(heard, eventIndex)?.metricWeight ?? 0;
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const sixFour of numerals) {
    const chord = chordOf(sixFour);
    if (!isTonicSixFour(chord.chord, sixFour.numeral, chord.bassMember))
      continue;
    const end = chord.end;
    if (end === undefined) {
      const hypothesis = opened(sixFour, chord, []);
      found.set(hypothesis.id, hypothesis);
      continue;
    }
    const resolutions = numerals.filter((each) => {
      const next = chordOf(each);
      return (
        keyId(each.key) === keyId(sixFour.key) &&
        next.start === end &&
        isRootPositionDominant(next.chord, each.numeral, next.bassMember) &&
        bassAt(next.start) === bassAt(chord.start)
      );
    });
    if (resolutions.length === 0) continue;
    const hypothesis = opened(
      sixFour,
      chord,
      resolutions.map((each) => each.id),
      weightAt(chord.start) > weightAt(end),
    );
    found.set(hypothesis.id, hypothesis);
  }
  const lost = all.flatMap((each) =>
    each.kind === "EmbellishingChord" &&
    each.role === "Cadential" &&
    !found.has(each.id) &&
    isLive(each)
      ? [{ ...each, status: "Closed" as const }]
      : [],
  );
  return [...found.values(), ...lost];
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
    id: `embellishing:${sixFour.id}:Cadential`,
    layer: "Function",
    label: "Cad⁶₄",
    claim: `In ${key}, the six-four embellishes V: its sixth and fourth are accented notes that resolve down to V's third and fifth.`,
    pattern: cadentialSixFour,
    start: chord.start,
    end: chord.end,
    status: !isLive(chord) ? "Closed" : chord.status,
    support: met / 3,
    restsOn: [sixFour.id, ...resolutionIds],
    reasons,
    role: "Cadential",
    key: sixFour.key,
  };
}
