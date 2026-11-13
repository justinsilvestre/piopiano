import { ActionType } from "#state/app/actionType.ts";
import type { Assistant } from "#state/settings/assistant.ts";

/** The actions of the assistant's part of the settings screen. */
export const settingsAssistantActions = {
  settingsAssistantChanged: (assistant: Assistant) =>
    ({ type: ActionType.SETTINGS_ASSISTANT_CHANGED, assistant }) as const,
  settingsAssistantPasswordTyped: (draft: string) =>
    ({ type: ActionType.SETTINGS_ASSISTANT_PASSWORD_TYPED, draft }) as const,
  settingsAssistantPasswordSubmitted: () =>
    ({ type: ActionType.SETTINGS_ASSISTANT_PASSWORD_SUBMITTED }) as const,
  settingsAssistantPasswordChangePressed: () =>
    ({ type: ActionType.SETTINGS_ASSISTANT_PASSWORD_CHANGE_PRESSED }) as const,
  settingsAssistantPasswordCancelled: () =>
    ({ type: ActionType.SETTINGS_ASSISTANT_PASSWORD_CANCELLED }) as const,
  settingsAssistantPasswordRemoved: () =>
    ({ type: ActionType.SETTINGS_ASSISTANT_PASSWORD_REMOVED }) as const,
  settingsAssistantCheckPressed: () =>
    ({ type: ActionType.SETTINGS_ASSISTANT_CHECK_PRESSED }) as const,
};

export type SettingsAssistantAction = ReturnType<
  (typeof settingsAssistantActions)[keyof typeof settingsAssistantActions]
>;

export const isSettingsAssistantAction = (action: {
  type: string;
}): action is SettingsAssistantAction =>
  action.type.startsWith("settingsAssistant/");
