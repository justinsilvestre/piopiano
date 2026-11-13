import { unlockAudioOnGesture } from "#web/bridges/audio-unlock.ts";
import {
  epochMs,
  heardAtMs,
  heardAudioSeconds,
  readOutput,
} from "#web/bridges/clocks.ts";
import {
  metronomeClicks,
  type SteadyBeat,
} from "#web/bridges/metronome-clicks.ts";
import type { MidiBackend } from "#web/bridges/midi.ts";
import type {
  Bridge,
  Click,
  Emit,
  Outgoing,
  OutputName,
  ScheduledNote,
  ScheduledStep,
} from "#web/protocol.ts";

/**
 * How far ahead of the audio clock built-in sounds are handed to the audio system, in seconds.
 * The audio system plays them on time even while the page is too busy to run the scheduler,
 * and they can still be silenced when playback stops.
 */
const LOOKAHEAD_SECONDS = 1;
/** How far ahead notes are sent to a MIDI output, in seconds. Sent messages cannot be withdrawn, so this lead is short to let stopping take effect quickly. */
const MIDI_LOOKAHEAD_SECONDS = 0.2;
/** Delay before the first scheduled note, so the start is never already in the past. */
const START_DELAY_SECONDS = 0.05;
const DEFAULT_VELOCITY = 80;

/** Something that can sound a note: the built-in synthesizer or a MIDI output. */
type Output = {
  lookaheadSeconds: number;
  noteOn(midi: number, velocity: number, at: number): void;
  noteOff(midi: number, at: number): void;
  allOff(): void;
};

/** Plays sounds and runs timed playback on the audio clock, reporting the cursor position to the app. */
export function createAudioBridge(
  midi: MidiBackend | null,
  emit: Emit,
): Bridge {
  let context: AudioContext | null = null;
  const getContext = () => {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  };
  // Creating an audio context sets up the audio device, which holds up the page for a moment,
  // so it is done while the page is idle rather than during the first tap.
  whenIdle(() => {
    context ??= new AudioContext();
  });
  unlockAudioOnGesture(getContext);
  const synth = createSynth(getContext);
  const metronome = createMetronome(getContext);
  const outputFor = (name: OutputName): Output =>
    name.startsWith("midi:") && midi
      ? createMidiOutput(midi, name.slice(5), getContext)
      : synth;

  let playback: Playback | null = null;
  const stopPlayback = () => {
    playback?.stop();
    playback = null;
  };

  return {
    handle(message: Outgoing) {
      switch (message.tag) {
        case "sound/play":
          playNow(getContext(), outputFor(message.output), message.notes);
          return true;
        case "sound/sequence":
          playSequence(getContext(), outputFor(message.output), message.steps);
          return true;
        case "sound/stopAll":
          stopPlayback();
          synth.allOff();
          return true;
        case "playback/start":
          stopPlayback();
          playback = startPlayback(
            getContext(),
            { notes: outputFor(message.output), clicks: metronome },
            message,
            emit,
          );
          return true;
        case "metronome/start":
          stopPlayback();
          playback = startMetronome(getContext(), metronome, {
            origin: getContext().currentTime + START_DELAY_SECONDS,
            beatSeconds: message.beatSeconds,
            beatsPerMeasure: message.beatsPerMeasure,
          });
          return true;
        case "playback/stop":
          stopPlayback();
          return true;
        case "playback/clicks":
          playback?.setClicks?.(message.clicks);
          return true;
        default:
          return false;
      }
    },
  };
}

function whenIdle(task: () => void) {
  if ("requestIdleCallback" in window) requestIdleCallback(task);
  else setTimeout(task, 1000);
}

function playNow(
  context: AudioContext,
  output: Output,
  notes: ScheduledNote[],
) {
  const at = context.currentTime + 0.01;
  for (const note of notes) {
    output.noteOn(note.midi, DEFAULT_VELOCITY, at);
    output.noteOff(note.midi, at + note.duration);
  }
}

function playSequence(
  context: AudioContext,
  output: Output,
  steps: ScheduledStep[],
) {
  const start = context.currentTime + 0.01;
  for (const step of steps) {
    for (const note of step.notes) {
      output.noteOn(note.midi, DEFAULT_VELOCITY, start + step.at);
      output.noteOff(note.midi, start + step.at + note.duration);
    }
  }
}

type Playback = { stop(): void; setClicks?(clicks: Click[]): void };

/** Computes when the run ends: after the last step's longest note, or half a second after a final rest. */
function endTime(steps: ScheduledStep[]): number {
  const last = steps[steps.length - 1];
  if (!last) return 0;
  return last.at + Math.max(0.5, ...last.notes.map((note) => note.duration));
}

function startPlayback(
  context: AudioContext,
  sounds: { notes: Output; clicks: Metronome },
  start: Extract<Outgoing, { tag: "playback/start" }>,
  emit: Emit,
): Playback {
  const { steps, loop } = start;
  let clicks = start.clicks;
  let origin = context.currentTime + START_DELAY_SECONDS;
  let originReported = false;
  let nextToSchedule = 0;
  let nextClick = 0;
  const output = sounds.notes;
  let nextToReport = 0;
  const length = endTime(steps);
  let timer = 0;
  let frame = 0;
  let stopped = false;

  const schedule = () => {
    const horizon = context.currentTime + output.lookaheadSeconds;
    const clickHorizon = context.currentTime + LOOKAHEAD_SECONDS;
    while (nextToSchedule < steps.length) {
      const step = steps[nextToSchedule];
      if (!step || origin + step.at > horizon) break;
      for (const note of step.notes) {
        output.noteOn(note.midi, DEFAULT_VELOCITY, origin + step.at);
        output.noteOff(note.midi, origin + step.at + note.duration);
      }
      nextToSchedule += 1;
    }
    while (nextClick < clicks.length) {
      const click = clicks[nextClick];
      if (!click || origin + click.at > clickHorizon) break;
      if (click.at < length)
        sounds.clicks.click(origin + click.at, click.accented);
      nextClick += 1;
    }
    if (nextToSchedule >= steps.length && loop && origin + length <= horizon) {
      origin += length;
      nextToSchedule = 0;
      nextClick = 0;
    }
  };

  // The audio clock stands still until the context is running, so the origin is reported only then.
  const reportOrigin = () => {
    if (originReported || context.state !== "running") return;
    originReported = true;
    emit({
      tag: "playback/started",
      originMs: epochMs(heardAtMs(origin, readOutput(context))),
    });
  };

  const report = () => {
    if (stopped) return;
    reportOrigin();
    const now = heardAudioSeconds(readOutput(context), performance.now());
    while (nextToReport < steps.length) {
      const step = steps[nextToReport];
      if (!step || origin + step.at > now) break;
      emit({ tag: "playback/position", index: step.index });
      nextToReport += 1;
    }
    if (nextToReport >= steps.length && now >= origin + length) {
      if (loop) {
        nextToReport = 0;
      } else {
        stop();
        emit({ tag: "playback/ended" });
        return;
      }
    }
    frame = requestAnimationFrame(report);
  };

  const stop = () => {
    stopped = true;
    clearInterval(timer);
    cancelAnimationFrame(frame);
    output.allOff();
    sounds.clicks.silence();
  };

  // Clicks already handed to the audio system are silenced, and the new ones are scheduled from now on.
  const setClicks = (next: Click[]) => {
    sounds.clicks.silence();
    clicks = next;
    const elapsed = context.currentTime - origin;
    const upcoming = clicks.findIndex((click) => click.at > elapsed);
    nextClick = upcoming === -1 ? clicks.length : upcoming;
    schedule();
  };

  schedule();
  timer = window.setInterval(schedule, 25);
  frame = requestAnimationFrame(report);
  return { stop, setClicks };
}

/** Clicks a steady beat until stopped. */
function startMetronome(
  context: AudioContext,
  metronome: Metronome,
  beat: SteadyBeat,
): Playback {
  let next = 0;
  const schedule = () => {
    const due = metronomeClicks(
      beat,
      next,
      context.currentTime + LOOKAHEAD_SECONDS,
    );
    for (const click of due.clicks) metronome.click(click.at, click.accented);
    next = due.next;
  };
  schedule();
  const timer = window.setInterval(schedule, 25);
  return {
    stop() {
      clearInterval(timer);
      metronome.silence();
    },
  };
}

/** Short clicks for the metronome, always on the built-in sound so they never mix with the piece on a MIDI instrument. */
type Metronome = {
  click(at: number, accented: boolean): void;
  /** Stops every click handed to the audio system that has not finished. */
  silence(): void;
};

function createMetronome(getContext: () => AudioContext): Metronome {
  const pending = new Set<OscillatorNode>();
  return {
    silence() {
      for (const oscillator of pending) oscillator.stop();
      pending.clear();
    },
    click(at: number, accented: boolean) {
      const context = getContext();
      const oscillator = context.createOscillator();
      oscillator.type = "square";
      oscillator.frequency.value = accented ? 1760 : 1320;
      const gain = context.createGain();
      gain.gain.setValueAtTime(accented ? 0.25 : 0.15, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.05);
      pending.add(oscillator);
      oscillator.onended = () => pending.delete(oscillator);
    },
  };
}

/** A small subtractive synthesizer with a piano-like envelope. */
function createSynth(getContext: () => AudioContext): Output {
  type Voice = {
    gain: GainNode;
    oscillators: OscillatorNode[];
    startAt: number;
    stopAt: number;
  };
  const voices = new Map<number, Voice[]>();
  let master: DynamicsCompressorNode | null = null;

  const getMaster = () => {
    const context = getContext();
    if (!master) {
      master = context.createDynamicsCompressor();
      master.threshold.value = -12;
      master.connect(context.destination);
    }
    return master;
  };

  const release = (voice: Voice, at: number) => {
    const end = Math.max(at, voice.gain.context.currentTime);
    voice.gain.gain.cancelScheduledValues(end);
    voice.gain.gain.setTargetAtTime(0, end, 0.04);
    // A voice released before it starts is stopped outright, since its envelope has been cancelled.
    const stopAt = end <= voice.startAt ? end : end + 0.3;
    for (const oscillator of voice.oscillators) oscillator.stop(stopAt);
  };

  return {
    lookaheadSeconds: LOOKAHEAD_SECONDS,
    noteOn(midi, velocity, at) {
      const context = getContext();
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const level = (velocity / 127) * 0.25;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + 0.005);
      gain.gain.setTargetAtTime(level * 0.35, at + 0.005, 0.6);
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.min(8000, frequency * 6), at);
      filter.frequency.setTargetAtTime(
        Math.min(4000, frequency * 2.5),
        at,
        0.4,
      );
      const fundamental = context.createOscillator();
      fundamental.type = "triangle";
      fundamental.frequency.value = frequency;
      const octave = context.createOscillator();
      octave.type = "sine";
      octave.frequency.value = frequency * 2;
      const overtone = context.createGain();
      overtone.gain.value = 0.2;
      fundamental.connect(filter);
      octave.connect(overtone).connect(filter);
      filter.connect(gain).connect(getMaster());
      const oscillators = [fundamental, octave];
      for (const oscillator of oscillators) oscillator.start(at);
      const voice = {
        gain,
        oscillators,
        startAt: at,
        stopAt: Number.POSITIVE_INFINITY,
      };
      voices.set(midi, [...(voices.get(midi) ?? []), voice]);
    },
    noteOff(midi, at) {
      const active = voices.get(midi) ?? [];
      const voice = active.find(
        (candidate) => candidate.stopAt === Number.POSITIVE_INFINITY,
      );
      if (!voice) return;
      voice.stopAt = at;
      release(voice, at);
      window.setTimeout(
        () =>
          voices.set(
            midi,
            (voices.get(midi) ?? []).filter((candidate) => candidate !== voice),
          ),
        Math.max(0, (at - getContext().currentTime) * 1000 + 400),
      );
    },
    allOff() {
      const now = getContext().currentTime;
      for (const active of voices.values())
        for (const voice of active) release(voice, now);
      voices.clear();
    },
  };
}

/** Sends notes to a MIDI output, converting audio-clock seconds to the MIDI timestamp clock. */
function createMidiOutput(
  midi: MidiBackend,
  outputId: string,
  getContext: () => AudioContext,
): Output {
  const sounding = new Set<number>();
  // Sends each message for when the built-in sound at the same audio time is heard, so the two stay together.
  const toMs = (at: number) => heardAtMs(at, readOutput(getContext()));
  return {
    lookaheadSeconds: MIDI_LOOKAHEAD_SECONDS,
    noteOn(note, velocity, at) {
      sounding.add(note);
      midi.send(outputId, [0x90, note, velocity], toMs(at));
    },
    noteOff(note, at) {
      midi.send(outputId, [0x80, note, 0], toMs(at));
    },
    allOff() {
      for (const note of sounding) midi.send(outputId, [0x80, note, 0]);
      sounding.clear();
      midi.send(outputId, [0xb0, 123, 0]);
    },
  };
}
