import { ActionType } from "#state/app/actionType.ts";
import type { Device } from "#state/midi.ts";
import type { Settings } from "#state/settings.ts";

/** The actions of the settings screen. */
export const settingsActions = {
  settingsSettingsChanged: (settings: Settings) =>
    ({ type: ActionType.SETTINGS_SETTINGS_CHANGED, settings }) as const,
  settingsInputChosen: (device: Device) =>
    ({ type: ActionType.SETTINGS_INPUT_CHOSEN, device }) as const,
  settingsExportPressed: () =>
    ({ type: ActionType.SETTINGS_EXPORT_PRESSED }) as const,
  settingsImportPressed: () =>
    ({ type: ActionType.SETTINGS_IMPORT_PRESSED }) as const,
  settingsClearPressed: () =>
    ({ type: ActionType.SETTINGS_CLEAR_PRESSED }) as const,
  settingsClearConfirmed: () =>
    ({ type: ActionType.SETTINGS_CLEAR_CONFIRMED }) as const,
  settingsClearCancelled: () =>
    ({ type: ActionType.SETTINGS_CLEAR_CANCELLED }) as const,
};

export type SettingsAction = ReturnType<
  (typeof settingsActions)[keyof typeof settingsActions]
>;

export const isSettingsAction = (action: {
  type: string;
}): action is SettingsAction => action.type.startsWith("settings/");
