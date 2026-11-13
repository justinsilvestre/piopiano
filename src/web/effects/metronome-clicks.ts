/** A metronome click, at a time in seconds on the audio clock. */
export type Click = { at: number; accented: boolean };

/** A steady beat on the audio clock, starting at `origin` seconds. */
export type SteadyBeat = {
  origin: number;
  beatSeconds: number;
  beatsPerMeasure: number;
};

/**
 * Lists the clicks of a steady beat from beat number `from` up to the `horizon` time on the audio clock,
 * with the first beat of each measure accented, and the number of the beat to continue from.
 */
export function metronomeClicks(
  beat: SteadyBeat,
  from: number,
  horizon: number,
): { clicks: Click[]; next: number } {
  const clicks: Click[] = [];
  if (beat.beatSeconds <= 0) return { clicks, next: from };
  let next = from;
  while (beat.origin + next * beat.beatSeconds <= horizon) {
    clicks.push({
      at: beat.origin + next * beat.beatSeconds,
      accented: next % beat.beatsPerMeasure === 0,
    });
    next += 1;
  }
  return { clicks, next };
}
