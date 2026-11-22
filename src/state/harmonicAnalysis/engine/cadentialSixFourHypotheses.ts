/**
 * Cadential six-fours. One opens on the tonic triad in second inversion, and is confirmed once V or V⁷ in root position follows
 * over the same bass note, in any octave, its fit then also saying whether the six-four fell on the stronger beat.
 * Once confirmed it lasts through that dominant, since the two chords together have a dominant function (Kostka, Payne & Almén, p. 135).
 * It closes if anything else follows.
 * The same six-four is also heard as part of the V it embellishes, its sixth and fourth above the bass being accented embellishing tones
 * that resolve down to V's fifth and third (Burstein & Straus, p. 224), so a reading of V from the six-four on gives it too (see `decoratedDominants.ts`).
 *
 * A cadential six-four is one event in the music, so there is one for each six-four, by where it begins and its key.
 * It rests on the readings of that chord, differing only in where they end, that a dominant resolves, and on the dominants heard from the six-four on
 * whose sixth and fourth have resolved; or before then on those still sounding.
 */

import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassUnder.ts";
import {
  type DecoratedDominant,
  decoratedDominantReader,
} from "#state/harmonicAnalysis/engine/decoratedDominants.ts";
import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isOfChordFoundElsewhere,
  numeralsOverChordsMeeting,
} from "#state/harmonicAnalysis/engine/placeLookup.ts";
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
import {
  type Key,
  keyId,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";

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
  const isNear = anchorsNear(numerals, changes, ranges);
  const sixFours = sixFourReader(heard, hypotheses);
  const worked = new Set<string>();
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const numeral of numerals) {
    if (
      !isNear.has(numeral.id) ||
      isOfChordFoundElsewhere(hypotheses, numeral) ||
      !sixFours.isAnchor(numeral)
    )
      continue;
    const id = cadentialSixFourId(numeral.start, numeral.key);
    if (worked.has(id)) continue;
    worked.add(id);
    const hypothesis = sixFours.cadentialSixFourAt(numeral.start, numeral.key);
    if (hypothesis !== undefined) found.set(id, hypothesis);
  }
  return rebuiltFrom(
    found,
    ofKinds(hypotheses, ["EmbellishingChord"]).flatMap((each) =>
      each.kind === "EmbellishingChord" && each.role === "Cadential"
        ? [each]
        : [],
    ),
    (each) =>
      worked.has(each.id)
        ? each.id
        : each.restsOn.find(
            (ground) =>
              isNear.has(ground) &&
              (hypotheses.get(ground)?.start ?? each.start) === each.start,
          ),
    new Set([...isNear, ...worked]),
  );
}

/**
 * The id of the reading, as a cadential six-four, of the tonic six-four whose numeral begins at the event in the key.
 * It is one reading however many readings of the chord there are that differ only in where they end.
 */
export function cadentialSixFourId(start: number, key: Key): string {
  return `embellishing:six-four:${start}:${keyId(key)}:Cadential`;
}

/**
 * The ids of the numerals a cadential six-four rests on that read its six-four as the tonic in second inversion,
 * as against the dominants that resolve it or are heard from it on.
 */
export function sixFourReadingIds(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadential: Hypothesis,
): readonly string[] {
  return cadential.restsOn.filter((id) => {
    const numeral = hypotheses.get(id);
    if (numeral?.kind !== "Numeral") return false;
    const chord = hypotheses.get(numeral.chordId);
    return (
      chord?.kind === "Chord" &&
      isTonicSixFour(chord.chord, numeral.numeral, numeral.bassMember)
    );
  });
}

/** A dominant that resolves one reading of the six-four, beginning where that reading ends. */
type Resolution = Readonly<{
  sixFour: NumeralHypothesis;
  dominant: NumeralHypothesis;
}>;

/**
 * Whether a numeral may give a cadential six-four, and the cadential six-four at an event in a key over every reading of the six-four there:
 * the live tonic six-fours that begin there, wherever each is read as ending, and the dominants heard from there on.
 */
function sixFourReader(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
) {
  const chordOf = (numeral: NumeralHypothesis) =>
    hypotheses.get(numeral.chordId) as ChordHypothesis;
  const bassOf = (numeral: NumeralHypothesis) =>
    bassNoteOf(heard, chordOf(numeral), numeral.start)?.pitchClass;
  const weightAt = (eventIndex: number) =>
    eventOf(heard, eventIndex)?.metricWeight ?? 0;
  const isSixFour = (numeral: NumeralHypothesis) => {
    const chord = chordOf(numeral);
    return isTonicSixFour(chord.chord, numeral.numeral, numeral.bassMember);
  };
  const decoratedDominantOf = decoratedDominantReader(heard, hypotheses);
  const isAnchor = (numeral: NumeralHypothesis) =>
    isSixFour(numeral) ||
    isRootPositionDominant(
      chordOf(numeral).chord,
      numeral.numeral,
      numeral.bassMember,
    );
  const numeralsAt = (start: number, key: Key) =>
    numeralsOverChordsMeeting(hypotheses, start, start).filter(
      (each) =>
        each.start === start &&
        keyId(each.key) === keyId(key) &&
        !isOfChordFoundElsewhere(hypotheses, each),
    );
  // The dominant after a reading may have settled, so it is looked up by place.
  const resolutionsOf = (sixFour: NumeralHypothesis): readonly Resolution[] => {
    const end = sixFour.end;
    if (end === undefined) return [];
    return numeralsOverChordsMeeting(hypotheses, end, end).flatMap((each) => {
      const next = chordOf(each);
      return keyId(each.key) === keyId(sixFour.key) &&
        next.start === end &&
        each.start === end &&
        isRootPositionDominant(next.chord, each.numeral, each.bassMember) &&
        bassOf(each) === bassOf(sixFour)
        ? [{ sixFour, dominant: each }]
        : [];
    });
  };
  const isAccented = (start: number, resolvedAt: number) =>
    weightAt(start) > weightAt(resolvedAt);
  const confirmed = (
    resolutions: readonly Resolution[],
    decorated: readonly DecoratedDominant[],
  ): EmbellishingChordHypothesis => {
    const sixFours = [...new Set(resolutions.map((each) => each.sixFour))];
    const dominants = [
      ...resolutions.map((each) => each.dominant),
      ...decorated.map((each) => each.dominant),
    ];
    // A dominant heard from the six-four on lasts as long as its numeral, which may end before its chord does.
    const ends = [
      ...resolutions.map((each) => chordOf(each.dominant).end),
      ...decorated.map((each) => each.dominant.end),
    ];
    const isGoingOn = ends.some((each) => each === undefined);
    const isAnyAccented =
      sixFours.some((each) => isAccented(each.start, each.end ?? each.start)) ||
      decorated.some((each) =>
        isAccented(each.dominant.start, each.resolvedAt ?? each.dominant.start),
      );
    return {
      ...opened([...sixFours, ...dominants], true, isAnyAccented),
      end: isGoingOn ? undefined : Math.max(...ends.map((each) => each ?? 0)),
      status: isGoingOn ? "Open" : "Ended",
    };
  };
  /**
   * The cadential six-four over the readings a dominant resolves and the dominants whose sixth and fourth have resolved, if any,
   * or else over those still sounding.
   */
  const cadentialSixFourAt = (start: number, key: Key) => {
    const numerals = numeralsAt(start, key);
    const readings = numerals.filter(isSixFour);
    const decorated = numerals.flatMap(
      (each) => decoratedDominantOf(each) ?? [],
    );
    const resolutions = readings.flatMap(resolutionsOf);
    const resolved = decorated.filter((each) => each.resolvedAt !== undefined);
    if (resolutions.length > 0 || resolved.length > 0)
      return confirmed(resolutions, resolved);
    const sounding = [
      ...readings.filter((each) => each.end === undefined),
      ...decorated.map((each) => each.dominant),
    ];
    return sounding.length === 0 ? undefined : opened(sounding, false);
  };
  return { isAnchor, cadentialSixFourAt };
}

/** The six-four as heard so far, over its grounds, its readings of the six-four first: before its resolution, only the sonority's condition is known. */
function opened(
  grounds: readonly NumeralHypothesis[],
  isResolved: boolean,
  isAccented?: boolean,
): EmbellishingChordHypothesis {
  const [sixFour] = grounds as readonly [NumeralHypothesis];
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
    id: cadentialSixFourId(sixFour.start, sixFour.key),
    layer: "Function",
    label: "Cad⁶₄",
    claim: `In ${key}, the six-four embellishes the V that follows it: its sixth and fourth are accented notes that resolve down to V's third and fifth.`,
    pattern: cadentialSixFour,
    start: sixFour.start,
    end: undefined,
    status: "Open",
    // A partly met definition is scored by the share of its conditions met, a choice of the analysis, not from a source.
    fit: met / 3,
    restsOn: [...new Set(grounds.map((each) => each.id))],
    reasons,
    role: "Cadential",
    key: sixFour.key,
  };
}
