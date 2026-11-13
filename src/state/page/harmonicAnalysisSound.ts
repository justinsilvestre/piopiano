/** What is sounded as the analysis is stepped through: the notes that begin at each step of the score. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/position.ts";
import { cursorIndexAt } from "#state/page/harmonicAnalysisStretch.ts";
import type { ScheduledNote } from "#state/score/schedule.ts";
import type { Step } from "#state/score/step.ts";

/** How long a whole note sounds. A note heard on its own is easier to place when it is held a little longer than in performance. */
const WHOLE_NOTE_SECONDS = 2.4;
const SHORTEST_SECONDS = 0.5;

/** For each step, the notes struck there, leaving out those held over from an earlier step. */
export function notesStruckAt(
  steps: readonly Step[],
): readonly (readonly ScheduledNote[])[] {
  return steps.map((step) =>
    step.notes
      .filter((note) => !note.tiedFromPrevious)
      .map((note) => ({
        midi: note.midi,
        durationSeconds: Math.max(
          SHORTEST_SECONDS,
          note.durationWholeNotes * WHOLE_NOTE_SECONDS,
        ),
      })),
  );
}

/** For each event of an analysis, the notes struck at the step drawn at the event's time, given each drawn step's time and notes. */
export function struckByEvent(
  analysis: Analysis,
  times: readonly number[],
  struck: readonly (readonly ScheduledNote[])[],
): readonly (readonly ScheduledNote[])[] {
  return analysis.events.map(({ onset }) => {
    const step = cursorIndexAt(times, onset);
    const isDrawnThere = Math.abs((times[step] ?? -1) - onset) < TOLERANCE;
    return isDrawnThere ? (struck[step] ?? []) : [];
  });
}
