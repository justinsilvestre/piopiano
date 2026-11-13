/**
 * The assistant's part of the settings screen: turning it on, the server's address and
 * credentials, checking the connection, choosing a model, and filling in new pieces.
 */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
import type { Connection } from "#state/assistant/status.ts";
import type { Assistant } from "#state/settings/assistant.ts";

/** `passwordDraft` holds the password being typed, while the user enters one. */
export type Model = Readonly<{
  passwordDraft: string | undefined;
  check: Check;
}>;

export type Check =
  | { kind: "NotChecked" }
  | { kind: "Checking" }
  | { kind: "Checked"; value: Connection };

export const init: Model = {
  passwordDraft: undefined,
  check: { kind: "NotChecked" },
};

export function update(action: AppAction, model: Model): Update<Model> {
  switch (action.type) {
    case ActionType.SETTINGS_ASSISTANT_CHANGED:
      return updated(
        model,
        dispatch(
          actions.settingsAssistantSaveAssistantRequested(action.assistant),
        ),
      );
    case ActionType.SETTINGS_ASSISTANT_PASSWORD_TYPED:
      return updated({ ...model, passwordDraft: action.draft });
    case ActionType.SETTINGS_ASSISTANT_PASSWORD_SUBMITTED:
      return updated(
        { ...model, passwordDraft: undefined, check: { kind: "NotChecked" } },
        dispatch(
          actions.settingsAssistantSavePasswordRequested(
            model.passwordDraft === undefined
              ? undefined
              : nonEmpty(model.passwordDraft),
          ),
        ),
      );
    case ActionType.SETTINGS_ASSISTANT_PASSWORD_CHANGE_PRESSED:
      return updated({ ...model, passwordDraft: "" });
    case ActionType.SETTINGS_ASSISTANT_PASSWORD_CANCELLED:
      return updated({ ...model, passwordDraft: undefined });
    case ActionType.SETTINGS_ASSISTANT_PASSWORD_REMOVED:
      return updated(
        { ...model, check: { kind: "NotChecked" } },
        dispatch(actions.settingsAssistantSavePasswordRequested(undefined)),
      );
    case ActionType.SETTINGS_ASSISTANT_CHECK_PRESSED:
      return updated(
        { ...model, check: { kind: "Checking" } },
        dispatch(actions.settingsAssistantCheckConnectionRequested()),
      );
    default:
      return updated(model);
  }
}

export function connectionChecked(connection: Connection, model: Model): Model {
  return { ...model, check: { kind: "Checked", value: connection } };
}

export function nonEmpty(text: string): string | undefined {
  return text === "" ? undefined : text;
}

export function checkMessage(check: Check): string {
  if (check.kind === "NotChecked") return "";
  if (check.kind === "Checking") return "Checking…";
  const connection = check.value;
  switch (connection.kind) {
    case "Reachable":
      return `Connected. The server offers ${connection.value.length} model(s).`;
    case "Unreachable":
      return `Could not reach the server (${connection.value}). If it is running, it may not accept requests from this page.`;
    case "PasswordRefused":
      return "The server was reached but refused the username or password.";
  }
}

/** The server's models once the connection is checked, and the chosen model in any case. */
export function modelOptions(
  assistant: Assistant,
  check: Check,
): readonly (readonly [string, string | undefined])[] {
  const offered =
    check.kind === "Checked" && check.value.kind === "Reachable"
      ? check.value.value
      : [];
  const names =
    assistant.model === "" || offered.includes(assistant.model)
      ? offered
      : [assistant.model, ...offered];
  return [
    [
      names.length === 0 ? "Check the connection to see the models" : "None",
      undefined,
    ],
    ...names.map((name) => [name, name] as const),
  ];
}
