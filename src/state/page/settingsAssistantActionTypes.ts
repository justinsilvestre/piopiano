export const settingsAssistantActionTypes = {
  SETTINGS_ASSISTANT_CHANGED: "settingsAssistant/changed",
  SETTINGS_ASSISTANT_PASSWORD_TYPED: "settingsAssistant/passwordTyped",
  SETTINGS_ASSISTANT_PASSWORD_SUBMITTED: "settingsAssistant/passwordSubmitted",
  SETTINGS_ASSISTANT_PASSWORD_CHANGE_PRESSED:
    "settingsAssistant/passwordChangePressed",
  SETTINGS_ASSISTANT_PASSWORD_CANCELLED: "settingsAssistant/passwordCancelled",
  SETTINGS_ASSISTANT_PASSWORD_REMOVED: "settingsAssistant/passwordRemoved",
  SETTINGS_ASSISTANT_CHECK_PRESSED: "settingsAssistant/checkPressed",
  SETTINGS_ASSISTANT_SAVE_ASSISTANT_REQUESTED:
    "settingsAssistant/saveAssistantRequested",
  SETTINGS_ASSISTANT_SAVE_PASSWORD_REQUESTED:
    "settingsAssistant/savePasswordRequested",
  SETTINGS_ASSISTANT_CHECK_CONNECTION_REQUESTED:
    "settingsAssistant/checkConnectionRequested",
} as const;
