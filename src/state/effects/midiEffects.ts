/** Listening to a MIDI instrument. */
import type { Posix } from "#core/time.ts";
import type * as Midi from "#state/midi.ts";

export type MidiEffects = {
  subscribeToMidi(listener: MidiListener): void;
  /** Listens to the input with the given id when it is connected, and otherwise to the first input connected. */
  selectMidiInput(id: string | undefined): void;
};

export type MidiListener = Readonly<{
  /** Called when devices are connected or disconnected, or when the input listened to changes. */
  changed: (state: Midi.State) => void;
  noteOn: (midi: number, at: Posix) => void;
  noteOff: (midi: number, at: Posix) => void;
}>;

export type MidiEffect = Readonly<{
  type: "selectMidiInput";
  id: string | undefined;
}>;

export const selectMidiInput = (id: string | undefined) =>
  ({ type: "selectMidiInput", id }) as const satisfies MidiEffect;
