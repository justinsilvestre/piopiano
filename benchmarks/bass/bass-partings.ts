/**
 * Where the experts name a chord and its bass, in hindsight: how far the engine prefers their chord, how far it has the same member in the bass,
 * and, where it prefers their chord over another bass, each such stretch with where a bass on the experts' note stands among the engine's.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { heardAt } from "../readings/heard-at.ts";
import { readingAt } from "../readings/reading-standing.ts";
import { isSameTriad } from "../readings/same-reading.ts";
import { stretchesOf } from "../readings/time-agreement.ts";
import {
  type BassPartingFigures,
  NO_BASS_PARTINGS,
} from "./bass-parting-figures.ts";
import {
  engineMemberWords,
  expertBassOf,
  noteNameWithOctave,
} from "./bass-parting-words.ts";
import {
  type BassReading,
  type BassStanding,
  bassNoteTakenAt,
  bassStandingOf,
} from "./bass-standing.ts";
import type { BassStretch } from "./bass-stretches.ts";

/** A stretch of one event, in hindsight, where the engine prefers the experts' chord with another member in the bass than theirs. */
export type BassParting = Readonly<{
  onset: number;
  end: number;
  event: number;
  reading: string;
  expertMember: number;
  expertBass: string;
  engineMember: string;
  engineBass: string | undefined;
  standing: BassStanding;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings"> &
  Pick<BassReading, "heard">;

/** The figures, with no places counted yet, and the partings in time order, given the snapshot of every event and each event's onset. */
export function bassPartingsOf(
  stretches: readonly BassStretch[],
  snapshots: readonly Reading[],
  eventOnsets: readonly number[],
): Readonly<{ figures: BassPartingFigures; partings: readonly BassParting[] }> {
  const last = snapshots.at(-1);
  const reading = last && { ...readingAt(last), heard: last.heard };
  const partings: BassParting[] = [];
  let figures = NO_BASS_PARTINGS;
  for (const stretch of stretches) {
    figures = {
      ...figures,
      shared: figures.shared + stretch.end - stretch.onset,
    };
    if (reading === undefined) continue;
    for (const { event, length } of stretchesOf(stretch, eventOnsets)) {
      const heard = heardAt(reading.hypotheses, reading.way, event);
      if (!isSameTriad(heard.chord, stretch.chord)) continue;
      figures = { ...figures, preferred: figures.preferred + length };
      if (heard.inversion === stretch.inversion)
        figures = { ...figures, sameBass: figures.sameBass + length };
      else {
        const parting = partingOf(reading, stretch, event, eventOnsets);
        if (parting === undefined) continue;
        partings.push(parting);
        figures = withTime(figures, parting);
      }
    }
  }
  return { figures, partings };
}

function partingOf(
  reading: BassReading,
  stretch: BassStretch,
  event: number,
  eventOnsets: readonly number[],
): BassParting | undefined {
  const heard = heardAt(reading.hypotheses, reading.way, event);
  const expertBass =
    heard.chord && expertBassOf(heard.chord, stretch.inversion);
  if (heard.chord === undefined || expertBass === undefined) return undefined;
  const taken = bassNoteTakenAt(reading, event);
  return {
    onset: Math.max(stretch.onset, eventOnsets[event] ?? 0),
    end: Math.min(stretch.end, eventOnsets[event + 1] ?? stretch.end),
    event,
    reading: stretch.reading,
    expertMember: stretch.inversion,
    expertBass: expertBass.name,
    engineMember: engineMemberWords(heard.chord, heard.inversion),
    engineBass: taken && noteNameWithOctave(taken),
    standing: bassStandingOf(reading, event, expertBass.pitchClass),
  };
}

function withTime(
  figures: BassPartingFigures,
  { onset, end, standing }: BassParting,
): BassPartingFigures {
  return {
    ...figures,
    standings: {
      ...figures.standings,
      [standing]: figures.standings[standing] + end - onset,
    },
  };
}
