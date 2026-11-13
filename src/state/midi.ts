/** What the app knows about MIDI devices, as reported by the MIDI bridge. */

import { sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";

export type State = Readonly<{
  supported: boolean;
  inputs: readonly Device[];
  outputs: readonly Device[];
  activeInputId: string | undefined;
  error: string | undefined;
}>;

export type Device = Readonly<{
  id: string;
  name: string;
}>;

/**
 * The input to listen to: the connected input the user chose most recently, given the names of
 * the inputs they have chosen, most recent first. Without any such input, the first one connected.
 */
export function preferredInput(
  preferredNames: readonly string[],
  state: State,
): Device | undefined {
  const rank = (device: Device) => {
    const position = preferredNames.indexOf(device.name);
    return position === -1 ? preferredNames.length : position;
  };
  const ranked = state.inputs.map(
    (device, position) => [[rank(device), position], device] as const,
  );
  return sortBy(([key]) => key, ranked)[0]?.[1];
}

export function activeInput(state: State): Device | undefined {
  return state.inputs.find((device) => device.id === state.activeInputId);
}

/** Inputs connected now that were not connected before. */
export function newInputs(before: State, after: State): readonly Device[] {
  const beforeIds = before.inputs.map((device) => device.id);
  return after.inputs.filter((device) => !beforeIds.includes(device.id));
}

export const unavailable = {
  supported: false,
  inputs: [],
  outputs: [],
  activeInputId: undefined,
  error: undefined,
} satisfies State;

const deviceDecoder: D.Decoder<Device> = D.combine<Device>({
  id: D.field("id", D.string),
  name: D.field("name", D.string),
});

export const decoder: D.Decoder<State> = D.combine<State>({
  supported: D.field("supported", D.bool),
  inputs: D.field("inputs", D.list(deviceDecoder)),
  outputs: D.field("outputs", D.list(deviceDecoder)),
  activeInputId: D.field("activeInputId", D.nullable(D.string)),
  error: D.field("error", D.nullable(D.string)),
});
