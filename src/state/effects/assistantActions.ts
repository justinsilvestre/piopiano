import { ActionType } from "#state/app/actionType.ts";
import type { Connection } from "#state/assistant/status.ts";

export const assistantActions = {
  assistantConnectionChecked: (connection: Connection) =>
    ({ type: ActionType.ASSISTANT_CONNECTION_CHECKED, connection }) as const,
  assistantReplied: (requestId: string, content: string) =>
    ({ type: ActionType.ASSISTANT_REPLIED, requestId, content }) as const,
  assistantFailed: (requestId: string) =>
    ({ type: ActionType.ASSISTANT_FAILED, requestId }) as const,
};

export type AssistantAction = ReturnType<
  (typeof assistantActions)[keyof typeof assistantActions]
>;
