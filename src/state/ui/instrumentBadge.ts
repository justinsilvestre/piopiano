/**
 * The instrument status shown at the top of each screen. Tapping it lists the connected MIDI
 * inputs, so the user can switch to another one without opening settings. It also points out
 * inputs that were connected since the user last looked and that they have never chosen.
 */
import { member } from "#core/list.ts";
import * as Midi from "#state/midi.ts";

export type State = Readonly<{
  open: boolean;
  unseen: readonly Midi.Device[];
}>;

export const closed: State = { open: false, unseen: [] };

/** Opens the menu, or closes it. Closing it also stops pointing out new inputs, since the user has now seen them. */
export function toggle(state: State): State {
  return state.open ? closed : { ...state, open: true };
}

/**
 * Points out inputs that have just been connected and that the user has never chosen, given the names
 * of the inputs they have chosen, and stops pointing out inputs that are no longer connected.
 */
export function inputsChanged(
  chosenNames: readonly string[],
  before: Midi.State,
  after: Midi.State,
  state: State,
): State {
  const unfamiliar = Midi.newInputs(before, after).filter(
    (device) => !chosenNames.includes(device.name),
  );
  return {
    ...state,
    unseen: [...state.unseen, ...unfamiliar].filter((device) =>
      member(device, after.inputs),
    ),
  };
}

/** The id of the badge's outermost element, used to tell clicks inside it from clicks elsewhere. */
export const elementId = "instrument-badge";

export function statusText(midi: Midi.State): string {
  if (!midi.supported) return "No MIDI in this browser";
  return Midi.activeInput(midi)?.name ?? "No instrument";
}
