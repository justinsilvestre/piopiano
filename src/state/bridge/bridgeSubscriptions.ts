import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Bridges } from "#state/bridge/bridges.ts";

/** Reports the events the bridges send on their own, such as notes played on a MIDI instrument, as `bridge…` actions. */
export function subscribeToBridges(
  bridges: Bridges,
  dispatch: (action: AppAction) => void,
) {
  bridges.subscribeToStorageProblems((reason) =>
    dispatch(actions.bridgeStorageFailed(reason)),
  );
  bridges.subscribeToMidi({
    changed: (state) => dispatch(actions.bridgeMidiChanged(state)),
    noteOn: (midi, at) => dispatch(actions.bridgeMidiNoteOn(midi, at)),
    noteOff: (midi, at) => dispatch(actions.bridgeMidiNoteOff(midi, at)),
  });
}
