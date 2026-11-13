/** The settings screen: instrument and sound preferences, appearance, the assistant, and data export, import, and deletion. */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Connection } from "#state/assistant/status.ts";
import * as BridgeEffect from "#state/bridge/bridgeEffect.ts";
import type * as Midi from "#state/midi.ts";
import * as SettingsAssistant from "#state/page/settingsAssistant.ts";
import { isSettingsAssistantAction } from "#state/page/settingsAssistantActions.ts";
import type { Settings, SoundOutput } from "#state/settings.ts";

export type Model = Readonly<{
  confirmingClear: boolean;
  assistant: SettingsAssistant.Model;
}>;

export const init: Model = {
  confirmingClear: false,
  assistant: SettingsAssistant.init,
};

export function connectionChecked(connection: Connection, model: Model): Model {
  return {
    ...model,
    assistant: SettingsAssistant.connectionChecked(connection, model.assistant),
  };
}

/** What the settings screen asks of the app, including what the assistant's part asks. */
export type AppRequest =
  | { readonly kind: "SaveSettings"; readonly settings: Settings }
  | { readonly kind: "ChooseInput"; readonly device: Midi.Device }
  | { readonly kind: "ExportData" }
  | { readonly kind: "ClearData" }
  | {
      readonly kind: "SaveAssistantPassword";
      readonly password: string | undefined;
    }
  | { readonly kind: "CheckAssistantConnection" };

export function update(
  current: Settings,
  action: AppAction,
  model: Model,
): PageUpdate<Model, AppRequest> {
  if (isSettingsAssistantAction(action)) {
    const [assistant, effects, requests] = SettingsAssistant.update(
      action,
      model.assistant,
    );
    return pageUpdated(
      { ...model, assistant },
      effects,
      requests.map((request) => assistantRequest(current, request)),
    );
  }
  switch (action.type) {
    case ActionType.SETTINGS_SETTINGS_CHANGED:
      return pageUpdated(
        model,
        [],
        [{ kind: "SaveSettings", settings: action.settings }],
      );
    case ActionType.SETTINGS_INPUT_CHOSEN:
      return pageUpdated(
        model,
        [],
        [{ kind: "ChooseInput", device: action.device }],
      );
    case ActionType.SETTINGS_EXPORT_PRESSED:
      return pageUpdated(model, [], [{ kind: "ExportData" }]);
    case ActionType.SETTINGS_IMPORT_PRESSED:
      return pageUpdated(model, [BridgeEffect.pickBundle()]);
    case ActionType.SETTINGS_CLEAR_PRESSED:
      return pageUpdated({ ...model, confirmingClear: true });
    case ActionType.SETTINGS_CLEAR_CONFIRMED:
      return pageUpdated(
        { ...model, confirmingClear: false },
        [],
        [{ kind: "ClearData" }],
      );
    case ActionType.SETTINGS_CLEAR_CANCELLED:
      return pageUpdated({ ...model, confirmingClear: false });
    default:
      return pageUpdated(model);
  }
}

function assistantRequest(
  settings: Settings,
  request: SettingsAssistant.AppRequest,
): AppRequest {
  switch (request.kind) {
    case "SaveAssistant":
      return {
        kind: "SaveSettings",
        settings: { ...settings, assistant: request.assistant },
      };
    case "SavePassword":
      return { kind: "SaveAssistantPassword", password: request.password };
    case "CheckConnection":
      return { kind: "CheckAssistantConnection" };
  }
}

/** Chooses the input picked from the list, and ignores an input that is no longer connected. */
export function inputChosen(
  midi: Midi.State,
  id: string,
): AppAction | undefined {
  const device = midi.inputs.find((candidate) => candidate.id === id);
  return device === undefined ? undefined : actions.settingsInputChosen(device);
}

export function soundOutputFromValue(value: string): SoundOutput {
  return value.startsWith("midi:")
    ? { kind: "MidiOutput", value: value.slice(5) }
    : { kind: "BuiltInSynth" };
}
