export const settingsActionTypes = {
  SETTINGS_SETTINGS_CHANGED: "settings/settingsChanged",
  SETTINGS_INPUT_CHOSEN: "settings/inputChosen",
  SETTINGS_EXPORT_PRESSED: "settings/exportPressed",
  SETTINGS_IMPORT_PRESSED: "settings/importPressed",
  SETTINGS_CLEAR_PRESSED: "settings/clearPressed",
  SETTINGS_CLEAR_CONFIRMED: "settings/clearConfirmed",
  SETTINGS_CLEAR_CANCELLED: "settings/clearCancelled",
  SETTINGS_SAVE_SETTINGS_REQUESTED: "settings/saveSettingsRequested",
  SETTINGS_CHOOSE_INPUT_REQUESTED: "settings/chooseInputRequested",
  SETTINGS_EXPORT_DATA_REQUESTED: "settings/exportDataRequested",
  SETTINGS_CLEAR_DATA_REQUESTED: "settings/clearDataRequested",
  SETTINGS_SAVE_ASSISTANT_PASSWORD_REQUESTED:
    "settings/saveAssistantPasswordRequested",
  SETTINGS_CHECK_ASSISTANT_CONNECTION_REQUESTED:
    "settings/checkAssistantConnectionRequested",
} as const;
