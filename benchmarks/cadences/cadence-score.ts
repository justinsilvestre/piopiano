/** What the cadence measure reads from the score itself: the beat in each measure, whether the tonic is on top as a goal arrives, and how long the music lasts. */
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { ScoreFacts } from "../references/cadence-of-numerals.ts";
import { beatLengthAt } from "../references/place-labels.ts";
import type { RomanText } from "../references/read-roman-text.ts";
import type { Passage } from "../references/reference-passage.ts";

const TOLERANCE = 1e-6;
/** A tempo counts quarter notes a minute, so that a whole note lasts 240 / bpm seconds; a score with none is played at 120. */
const WHOLE_NOTE_SECONDS_AT_ONE_BPM = 240;
const DEFAULT_BPM = 120;

/** The facts of the passage, with beats counted as the analysis's time signatures count them. */
export function scoreFactsOf(
  passage: Passage,
  meters: Pick<RomanText, "beatLength" | "meters">,
): ScoreFacts {
  return {
    beatLengthAt: (measure) => beatLengthAt(meters, measure),
    spans: passage.spans,
    isTonicOnTop: (onset, key) => isTonicOnTop(passage, onset, key),
  };
}

/** Whether the highest note sounding at the time is the key's tonic. */
function isTonicOnTop(passage: Passage, onset: number, key: Key): boolean {
  const sounding = passage.steps.flatMap((step) =>
    step.timestamp <= onset + TOLERANCE
      ? step.notes.filter(
          (note) =>
            step.timestamp + note.durationWholeNotes > onset + TOLERANCE,
        )
      : [],
  );
  const highest = Math.max(...sounding.map((note) => note.midi));
  return Number.isFinite(highest) && highest % 12 === pitchClassOf(key.tonic);
}

/** How long the passage lasts in minutes at its written tempos, from its first event to the end of its last measure. */
export function minutesOf(passage: Passage): number {
  const end = Math.max(
    0,
    ...[...passage.spans.values()].map((span) => span.start + span.length),
  );
  const seconds = passage.steps.reduce((sum, step, index) => {
    const next = passage.steps[index + 1]?.timestamp ?? end;
    const bpm = step.bpm > 0 ? step.bpm : DEFAULT_BPM;
    return (
      sum +
      (Math.max(0, next - step.timestamp) * WHOLE_NOTE_SECONDS_AT_ONE_BPM) / bpm
    );
  }, 0);
  return seconds / 60;
}
