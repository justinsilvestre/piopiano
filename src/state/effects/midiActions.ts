import type { Posix } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";
import type * as Midi from "#state/midi.ts";

export const midiActions = {
  midiChanged: (state: Midi.State) =>
    ({ type: ActionType.MIDI_CHANGED, state }) as const,
  midiNoteOn: (midi: number, at: Posix) =>
    ({ type: ActionType.MIDI_NOTE_ON, midi, at }) as const,
  midiNoteOff: (midi: number, at: Posix) =>
    ({ type: ActionType.MIDI_NOTE_OFF, midi, at }) as const,
};

export type MidiAction = ReturnType<
  (typeof midiActions)[keyof typeof midiActions]
>;
