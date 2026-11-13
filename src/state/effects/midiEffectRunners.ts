import { type AppAction, actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { Effects } from "#state/app/effects.ts";
import type { MidiEffect } from "#state/effects/midiEffects.ts";

export const midiEffectRunners = {
  selectMidiInput: ({ id }, { effects }) => effects.selectMidiInput(id),
} satisfies EffectRunners<MidiEffect>;

/** Reports the MIDI devices as they change, and the notes played on the input listened to. */
export function reportMidiEvents(
  effects: Effects,
  dispatch: (action: AppAction) => void,
) {
  effects.subscribeToMidi({
    changed: (state) => dispatch(actions.midiChanged(state)),
    noteOn: (midi, at) => dispatch(actions.midiNoteOn(midi, at)),
    noteOff: (midi, at) => dispatch(actions.midiNoteOff(midi, at)),
  });
}
