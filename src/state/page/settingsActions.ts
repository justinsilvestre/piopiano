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
  /** Asks the app to keep the settings. */
  settingsSaveSettingsRequested: (settings: Settings) =>
    ({ type: ActionType.SETTINGS_SAVE_SETTINGS_REQUESTED, settings }) as const,
  /** Asks the app to listen to the input the user chose. */
  settingsChooseInputRequested: (device: Device) =>
    ({ type: ActionType.SETTINGS_CHOOSE_INPUT_REQUESTED, device }) as const,
  /** Asks the app to export the user's data as a bundle. */
  settingsExportDataRequested: () =>
    ({ type: ActionType.SETTINGS_EXPORT_DATA_REQUESTED }) as const,
  /** Asks the app to delete all the user's data. */
  settingsClearDataRequested: () =>
    ({ type: ActionType.SETTINGS_CLEAR_DATA_REQUESTED }) as const,
  /** Asks the app to keep the assistant's password, or to forget it when there is none. */
  settingsSaveAssistantPasswordRequested: (password: string | undefined) =>
    ({
      type: ActionType.SETTINGS_SAVE_ASSISTANT_PASSWORD_REQUESTED,
      password,
    }) as const,
  /** Asks the app to check the connection to the assistant's server. */
  settingsCheckAssistantConnectionRequested: () =>
    ({
      type: ActionType.SETTINGS_CHECK_ASSISTANT_CONNECTION_REQUESTED,
    }) as const,
};

export type SettingsAction = ReturnType<
  (typeof settingsActions)[keyof typeof settingsActions]
>;

export const isSettingsAction = (action: {
  type: string;
}): action is SettingsAction => action.type.startsWith("settings/");
