/** The parts of an event that place it in time. */
type TimedEvent = Readonly<{
  onset: number;
  measureStart: number;
  measureLength: number;
  bpm: number;
}>;

/**
 * How many seconds pass from one event to the next, at the earlier one's tempo in quarter notes a minute.
 * Across a jump in the written score, as at a repeat, the time runs to the end of the earlier event's measure and on from the start of the later one's.
 */
export function secondsBetween(before: TimedEvent, event: TimedEvent): number {
  const wholeNotes =
    event.measureStart === before.measureStart
      ? event.onset - before.onset
      : before.measureStart +
        before.measureLength -
        before.onset +
        (event.onset - event.measureStart);
  return secondsOf(Math.max(0, wholeNotes), before);
}

/** How many seconds the given length in whole notes lasts at the event's tempo. */
export function secondsOf(
  wholeNotes: number,
  event: Readonly<{ bpm: number }>,
): number {
  return (wholeNotes * 240) / quarterNotesPerMinute(event);
}

/** The event's tempo, or 120 quarter notes a minute where the score gives none. */
function quarterNotesPerMinute(event: Readonly<{ bpm: number }>): number {
  return event.bpm > 0 ? event.bpm : 120;
}
