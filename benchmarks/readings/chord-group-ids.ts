/**
 * Which chord readings the analysis screen gathers into one group of rivals of the same notes, worked out by the screen's own grouping.
 * The chords heard are those on the best path of the chord layer.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  chordGroupsOf,
  type Sonority,
} from "#state/page/harmonicAnalysis/chordGroups.ts";

type Reading = Pick<Snapshot, "heard" | "rankings">;

/** The ids of the readings in each group, among the chord readings shown at one event of the snapshot. */
export function chordGroupIdsOf(
  reading: Reading,
  shown: readonly ChordHypothesis[],
): readonly (readonly string[])[] {
  const onPath = new Set((reading.rankings.Chord?.best ?? []).map(idOf));
  const sonorityOf = sonorityFinder(reading);
  const heard = shown.filter((each) => onPath.has(each.id));
  const rivals = shown.filter((each) => !onPath.has(each.id));
  return chordGroupsOf(heard.map(sonorityOf), rivals.map(sonorityOf)).map(
    (group) => group.map(idOf),
  );
}

const idOf = ({ id }: Readonly<{ id: string }>) => id;

/** The sonority of a chord reading, which holds the pitch classes of its members, over the span it has by the latest event heard. */
function sonorityFinder({ heard }: Pick<Reading, "heard">) {
  const { notes, events } = heard.observations;
  const until = events[heard.eventIndex + 1]?.onset ?? lastEndOf(notes);
  return (chord: ChordHypothesis): Sonority => ({
    id: chord.id,
    label: chord.label,
    start: events[chord.start]?.onset ?? until,
    end: chord.end === undefined ? until : (events[chord.end]?.onset ?? until),
    pitchClasses: [
      ...new Set(chord.memberIds.flatMap((id) => notes[id]?.pitchClass ?? [])),
    ],
    pitchNames: new Map(),
    parts: [],
  });
}

const lastEndOf = (notes: readonly Readonly<{ end: number }>[]) =>
  Math.max(0, ...notes.map((note) => note.end));
