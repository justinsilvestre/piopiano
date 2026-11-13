/** Sounding notes and playing runs of steps, on the built-in synthesizer or a MIDI output. */
import type { Posix } from "#core/time.ts";
import type { Beat } from "#state/play/timing.ts";
import type {
  Click,
  ScheduledNote,
  ScheduledStep,
} from "#state/score/schedule.ts";
import type { SoundOutput } from "#state/settings.ts";

export type SoundEffects = {
  /** Sounds notes right away. */
  playNotes(output: SoundOutput, notes: readonly ScheduledNote[]): void;
  /** Sounds a short timed run of steps without reporting its progress. */
  playSequence(output: SoundOutput, steps: readonly ScheduledStep[]): void;
  /** Stops the playback and silences every note of the built-in synthesizer. */
  stopSounds(): void;
  /** Stops any playback and starts the given one, reporting its progress to the listener. */
  startPlayback(playback: Playback, listener: PlaybackListener): void;
  /** Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played. */
  setPlaybackClicks(clicks: readonly Click[]): void;
  /** Stops any playback and clicks every beat until stopped, accenting the first beat of each measure. */
  startMetronome(beat: Beat): void;
  stopPlayback(): void;
};

/** A run of steps to play with the cursor following, along with any metronome clicks, repeated when `loop` is true. */
export type Playback = Readonly<{
  output: SoundOutput;
  loop: boolean;
  steps: readonly ScheduledStep[];
  clicks: readonly Click[];
}>;

export type PlaybackListener = Readonly<{
  /** Called once the sound starts, with the time at which the playback's timeline begins. */
  started: (origin: Posix) => void;
  /** Called as each step is heard, with the step's index in the score. */
  reached: (index: number) => void;
  ended: () => void;
}>;

export type SoundEffect =
  | Readonly<{
      type: "playNotes";
      output: SoundOutput;
      notes: readonly ScheduledNote[];
    }>
  | Readonly<{
      type: "playSequence";
      output: SoundOutput;
      steps: readonly ScheduledStep[];
    }>
  | Readonly<{ type: "stopSounds" }>
  | Readonly<{ type: "startPlayback"; playback: Playback }>
  | Readonly<{ type: "setPlaybackClicks"; clicks: readonly Click[] }>
  | Readonly<{ type: "startMetronome"; beat: Beat }>
  | Readonly<{ type: "stopPlayback" }>;

/** Sounds notes right away, for the user's own playing or the accompanying hand. */
export const playNotes = (
  output: SoundOutput,
  notes: readonly ScheduledNote[],
) => ({ type: "playNotes", output, notes }) as const satisfies SoundEffect;

export const stopSounds = () =>
  ({ type: "stopSounds" }) as const satisfies SoundEffect;

/** Sounds a short timed run of steps, such as the accompanying hand, without moving the cursor. */
export const playSequence = (
  output: SoundOutput,
  steps: readonly ScheduledStep[],
) => ({ type: "playSequence", output, steps }) as const satisfies SoundEffect;

/** Plays a run of steps with the cursor following, along with any metronome clicks. */
export const startPlayback = (
  output: SoundOutput,
  loop: boolean,
  steps: readonly ScheduledStep[],
  clicks: readonly Click[],
) =>
  ({
    type: "startPlayback",
    playback: { output, loop, steps, clicks },
  }) as const satisfies SoundEffect;

/** Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played. */
export const setPlaybackClicks = (clicks: readonly Click[]) =>
  ({ type: "setPlaybackClicks", clicks }) as const satisfies SoundEffect;

/** Clicks every beat until playback stops, accenting the first beat of each measure. */
export const startMetronome = (beat: Beat) =>
  ({ type: "startMetronome", beat }) as const satisfies SoundEffect;

export const stopPlayback = () =>
  ({ type: "stopPlayback" }) as const satisfies SoundEffect;
