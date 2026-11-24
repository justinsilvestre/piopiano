/**
 * The melody note that decides whether an authentic cadence is perfect: a PAC has 1̂ in the melody over the I (Kostka, Payne & Almén, p. 145).
 * It is the highest note sounding as the goal chord arrives, unless that note lies outside the chord and resolves into it by step
 * as the next notes are struck, within the measure and on a beat no stronger, over the same bass: then it is the highest note sounding there.
 * Bass notes struck alone on members of the goal chord before then are passed over, as part of the same figure.
 * The I begins as soon as its bass arrives, and the dominant's notes held over it are its suspensions and retardations (pp. 198, 211);
 * an accented note that resolves by step into the chord is an appoggiatura (pp. 205–206).
 * Caplin places the cadence's arrival where the final harmony first appears, and finds that the melody often closes somewhat after it,
 * through the resolution of suspensions (*Cadence*, p. 31), with 2̂–1̂ or 7̂–1̂ as the usual last gesture (p. 62).
 * Reading the melody's close at the resolution rather than at the arrival is the analysis's inference from these pages: none of them says
 * in so many words which note decides the kind of cadence. The span is the one within which held notes open the chord on a new bass (see `chordOpening.ts`).
 * Until the resolution is heard, the note at the arrival decides.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isBassAloneUnder,
  struckAt,
  suspensionResolutionOf,
} from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import {
  isInMeasureOf,
  isNoWeakerThan,
} from "#state/harmonicAnalysis/engine/layers/chords/chordOpening.ts";
import {
  bassAt,
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { PitchClass } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";

export function cadenceSopranoOf(
  heard: Heard,
  goalChord: ChordHypothesis,
): PitchClass | undefined {
  const arrival = goalChord.start;
  const top = soundingAt(heard, arrival)[0];
  if (
    top === undefined ||
    pitchClassesOf(goalChord.chord).includes(top.pitchClass)
  )
    return top?.pitchClass;
  const resolution = resolutionAfter(heard, goalChord, top);
  const isResolved =
    resolution !== undefined &&
    isInMeasureOf(heard, arrival, resolution) &&
    isNoWeakerThan(heard, arrival, resolution) &&
    bassAt(heard, resolution)?.pitchClass ===
      bassAt(heard, arrival)?.pitchClass &&
    suspensionResolutionOf(
      goalChord.chord,
      top.midi,
      struckAt(heard, resolution),
    ) !== undefined;
  return isResolved
    ? soundingAt(heard, resolution)[0]?.pitchClass
    : top.pitchClass;
}

/** The first event after the goal chord's arrival at which a note is struck, other than bass notes struck alone under the held note, once it has been heard. */
function resolutionAfter(
  heard: Heard,
  goalChord: ChordHypothesis,
  held: ObservedNote,
): number | undefined {
  for (let index = goalChord.start + 1; index <= heard.eventIndex; index++)
    if (!isBassAloneUnder(heard, index, goalChord.chord, [held])) return index;
  return undefined;
}
