/** How many readings the engine offers at each moment of the music, and how much of the music it leaves without any chord. */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { isShownAt } from "./shown-at.ts";

/**
 * Over some events, the time in whole notes, and summed over the events and weighted by each one's time: the number of distinct keys,
 * of distinct chords by root and quality, and of distinct chord roots among the hypotheses the screen shows at the event, and the time with no chord shown.
 */
export type MomentTally = Readonly<{
  time: number;
  keys: number;
  chords: number;
  roots: number;
  blank: number;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "rankings">;

type TimedEvent = Readonly<{ event: number; length: number }>;

export const NO_MOMENTS: MomentTally = {
  time: 0,
  keys: 0,
  chords: 0,
  roots: 0,
  blank: 0,
};

export function momentTallyOf(
  events: readonly TimedEvent[],
  reading: Reading | undefined,
): MomentTally {
  const all = [...(reading?.hypotheses.values() ?? [])];
  const keys = all.filter((each) => each.kind === "Key");
  const chords = all.filter((each) => each.kind === "Chord");
  return events.reduce((tally, { event, length }) => {
    const distinct = (among: readonly Hypothesis[], nameOf: Naming) =>
      new Set(
        among
          .filter(
            (each) => reading !== undefined && isShownAt(reading, each, event),
          )
          .map(nameOf),
      ).size;
    const chordCount = distinct(chords, chordName);
    return {
      time: tally.time + length,
      keys: tally.keys + distinct(keys, keyName) * length,
      chords: tally.chords + chordCount * length,
      roots: tally.roots + distinct(chords, rootName) * length,
      blank: tally.blank + (chordCount === 0 ? length : 0),
    };
  }, NO_MOMENTS);
}

type Naming = (hypothesis: Hypothesis) => string;

const keyName: Naming = (each) =>
  each.kind === "Key" ? `${pitchClassOf(each.key.tonic)} ${each.key.mode}` : "";

const chordName: Naming = (each) =>
  each.kind === "Chord"
    ? `${pitchClassOf(each.chord.root)} ${each.chord.quality}`
    : "";

const rootName: Naming = (each) =>
  each.kind === "Chord" ? String(pitchClassOf(each.chord.root)) : "";

export function summedMoments(all: readonly MomentTally[]): MomentTally {
  return all.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      keys: sum.keys + each.keys,
      chords: sum.chords + each.chords,
      roots: sum.roots + each.roots,
      blank: sum.blank + each.blank,
    }),
    NO_MOMENTS,
  );
}

/** The music's time from its first event to its end, and the time with no live chord at the time, in the snapshot after each event itself, and in hindsight. */
export type MusicBlanks = Readonly<{
  time: number;
  atTheTime: number;
  hindsight: number;
}>;

export function musicBlanksOf(
  snapshots: readonly Reading[],
  eventOnsets: readonly number[],
  end: number,
): MusicBlanks {
  const events = eventOnsets.map((onset, event) => ({
    event,
    length: Math.max(0, (eventOnsets[event + 1] ?? end) - onset),
  }));
  return {
    time: events.reduce((sum, each) => sum + each.length, 0),
    atTheTime: events.reduce(
      (sum, each) => sum + momentTallyOf([each], snapshots[each.event]).blank,
      0,
    ),
    hindsight: momentTallyOf(events, snapshots.at(-1)).blank,
  };
}

export function summedMusicBlanks(all: readonly MusicBlanks[]): MusicBlanks {
  return all.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      atTheTime: sum.atTheTime + each.atTheTime,
      hindsight: sum.hindsight + each.hindsight,
    }),
    { time: 0, atTheTime: 0, hindsight: 0 },
  );
}
