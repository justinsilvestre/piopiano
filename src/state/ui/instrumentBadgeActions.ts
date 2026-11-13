import { ActionType } from "#state/app/actionType.ts";
import type { Device } from "#state/midi.ts";

/** The actions of the instrument badge. */
export const instrumentBadgeActions = {
  instrumentBadgeToggled: () =>
    ({ type: ActionType.INSTRUMENT_BADGE_TOGGLED }) as const,
  instrumentBadgeFocusLeft: () =>
    ({ type: ActionType.INSTRUMENT_BADGE_FOCUS_LEFT }) as const,
  instrumentBadgeChosen: (device: Device) =>
    ({ type: ActionType.INSTRUMENT_BADGE_CHOSEN, device }) as const,
};

export type InstrumentBadgeAction = ReturnType<
  (typeof instrumentBadgeActions)[keyof typeof instrumentBadgeActions]
>;

export const isInstrumentBadgeAction = (action: {
  type: string;
}): action is InstrumentBadgeAction =>
  action.type.startsWith("instrumentBadge/");
