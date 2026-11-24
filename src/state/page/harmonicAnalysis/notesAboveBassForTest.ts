/** For tests of the screen: an analysis whose best path of chords hears some notes above the real bass of their chord. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { melody } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** The id of the chord that `withNotesAboveBass` adds. */
export const CHORD_OVER_FIGURE = "chord-over-figure";

/** A note id that stands for the chord's real bass, which no test passage reaches. */
const REAL_BASS = 1000;

/**
 * The analysis with one chord on its best path of chords after the given event, as the engine would hold it:
 * the chord hears each of the given notes in the bass above its real bass.
 */
export function withNotesAboveBass(
  analysis: Analysis,
  eventIndex: number,
  noteIds: readonly number[],
): Analysis {
  const chord = {
    ...chordForTest(CHORD_OVER_FIGURE, [0, undefined]),
    basses: noteIds.map((noteId, index) => ({
      from: index,
      noteId,
      member: 0,
      realNoteId: REAL_BASS,
    })),
  };
  const [first] = snapshotsOf(melody("C5"));
  const snapshot = first && {
    ...first,
    hypotheses: new Map([[chord.id, chord]]),
  };
  const best = [{ id: chord.id, from: 0, to: eventIndex + 1 }];
  return {
    ...analysis,
    snapshots: analysis.events.flatMap(() => snapshot ?? []),
    events: analysis.events.map((event, index) =>
      index === eventIndex
        ? {
            ...event,
            rankings: {
              ...event.rankings,
              Harmony: { best, alternatives: [], margin: 0 },
            },
          }
        : event,
    ),
  };
}
