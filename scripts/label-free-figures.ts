/**
 * The checks of the harmonic analysis that need no expert's analysis, worked out for one passage from the engine's snapshot after each of its events:
 * how often the preferred reading changes, how much of the music has no preferred reading, the readings preferred in the end that were not offered
 * when their music was heard, and how many keys and chords the analysis offers at each moment.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { momentTallyOf } from "../benchmarks/readings/moment-readings.ts";
import { isShownAt } from "../benchmarks/readings/shown-at.ts";

type Reading = Pick<Snapshot, "heard" | "hypotheses" | "rankings">;

type Layer = "Chord" | "Key";

/** Some stretches of the music: their time in whole notes, summed, and the event each stretch begins at. */
export type Stretches = Readonly<{ time: number; starts: readonly number[] }>;

/**
 * For one layer: `changes` counts the stretches of music, each a run of events, to which a snapshot prefers another reading than the snapshot before it did.
 * `blankAtTheTime` is the music with no preferred reading in the snapshot after its own event, and `blankInHindsight` the same in the last snapshot.
 * `late` is the music whose reading preferred in the last snapshot was not shown, as the analysis screen shows readings, in the snapshot
 * at the last event of the stretch that reading is preferred over.
 */
export type LayerFigures = Readonly<{
  changes: number;
  blankAtTheTime: Stretches;
  blankInHindsight: Stretches;
  late: Stretches;
}>;

/**
 * A passage's figures: its events, its time in whole notes, each layer's figures, and the number of distinct keys and of distinct chords
 * the last snapshot shows at each event, summed over the events and weighted by each one's time.
 */
export type PassageFigures = Readonly<{
  events: number;
  time: number;
  chord: LayerFigures;
  key: LayerFigures;
  keys: number;
  chords: number;
}>;

/** The passage's figures, given the snapshot after each event and each event's length in whole notes. */
export function labelFreeFiguresOf(
  snapshots: readonly Reading[],
  lengths: readonly number[],
): PassageFigures {
  const tally = momentTallyOf(
    lengths.map((length, event) => ({ event, length })),
    snapshots.at(-1),
  );
  return {
    events: lengths.length,
    time: tally.time,
    chord: layerFiguresOf("Chord", snapshots, lengths),
    key: layerFiguresOf("Key", snapshots, lengths),
    keys: tally.keys,
    chords: tally.chords,
  };
}

function layerFiguresOf(
  layer: Layer,
  snapshots: readonly Reading[],
  lengths: readonly number[],
): LayerFigures {
  const preferred = snapshots.map((each) =>
    preferredReadingsOf(each, layer, lengths.length),
  );
  const last = preferred.at(-1) ?? [];
  return {
    changes: changesOf(preferred),
    blankAtTheTime: stretchesOf(
      lengths.map((_, event) => preferred[event]?.[event] === undefined),
      lengths,
    ),
    blankInHindsight: stretchesOf(
      last.map((each) => each === undefined),
      lengths,
    ),
    late: stretchesOf(lateEventsOf(layer, snapshots, lengths.length), lengths),
  };
}

/** The reading the snapshot's best path takes at each event, by name, where it takes one. */
function preferredReadingsOf(
  reading: Reading,
  layer: Layer,
  eventCount: number,
): readonly (string | undefined)[] {
  const names: (string | undefined)[] = Array(eventCount).fill(undefined);
  for (const segment of reading.rankings[layer]?.best ?? []) {
    const name = nameOf(reading.hypotheses.get(segment.id));
    for (let event = segment.from; event < segment.to; event++)
      if (event < eventCount) names[event] = name;
  }
  return names;
}

/** The runs of events, among those each snapshot has heard, whose preferred reading differs from the one the snapshot before preferred. */
function changesOf(preferred: readonly (readonly (string | undefined)[])[]) {
  let changes = 0;
  for (let at = 1; at < preferred.length; at++) {
    const before = preferred[at - 1] ?? [];
    const now = preferred[at] ?? [];
    const changed = before
      .slice(0, at)
      .map(
        (name, event) =>
          name !== undefined && now[event] !== undefined && now[event] !== name,
      );
    changes += runStartsOf(changed).length;
  }
  return changes;
}

/** Whether, at each event, the reading preferred in the last snapshot was not shown in the snapshot at the end of the stretch it is preferred over. */
function lateEventsOf(
  layer: Layer,
  snapshots: readonly Reading[],
  eventCount: number,
): readonly boolean[] {
  const last = snapshots.at(-1);
  const late: boolean[] = Array(eventCount).fill(false);
  for (const segment of last?.rankings[layer]?.best ?? []) {
    const name = nameOf(last?.hypotheses.get(segment.id));
    const atTheTime = snapshots[Math.min(segment.to, eventCount) - 1];
    if (atTheTime === undefined) continue;
    const ofLayer = [...atTheTime.hypotheses.values()].filter(
      (each) => each.kind === layer && nameOf(each) === name,
    );
    for (let event = segment.from; event < segment.to; event++)
      late[event] = !ofLayer.some((each) => isShownAt(atTheTime, each, event));
  }
  return late;
}

function stretchesOf(
  isIn: readonly boolean[],
  lengths: readonly number[],
): Stretches {
  return {
    time: isIn.reduce(
      (sum, each, event) => sum + (each ? (lengths[event] ?? 0) : 0),
      0,
    ),
    starts: runStartsOf(isIn),
  };
}

function runStartsOf(isIn: readonly boolean[]): readonly number[] {
  return isIn.flatMap((each, event) =>
    each && !isIn[event - 1] ? [event] : [],
  );
}

/** A key by its tonic's pitch class and its mode, and a chord by its root's pitch class and its quality. */
function nameOf(hypothesis: Hypothesis | undefined): string | undefined {
  if (hypothesis?.kind === "Key")
    return `${pitchClassOf(hypothesis.key.tonic)} ${hypothesis.key.mode}`;
  if (hypothesis?.kind === "Chord")
    return `${pitchClassOf(hypothesis.chord.root)} ${hypothesis.chord.quality}`;
  return undefined;
}
