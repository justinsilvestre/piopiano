/** The settings screen: instrument and sound preferences, appearance, the assistant, and data export, import, and deletion. */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch, type Effect } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
import type { Connection } from "#state/assistant/status.ts";
import * as Outgoing from "#state/bridge/outgoing.ts";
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

export function update(
  current: Settings,
  action: AppAction,
  model: Model,
): Update<Model> {
  if (isSettingsAssistantAction(action)) {
    const [assistant, effects] = SettingsAssistant.update(
      action,
      model.assistant,
    );
    return updated(
      { ...model, assistant },
      ...effects.map((effect) => assistantEffect(current, effect)),
    );
  }
  switch (action.type) {
    case ActionType.SETTINGS_SETTINGS_CHANGED:
      return updated(
        model,
        dispatch(actions.settingsSaveSettingsRequested(action.settings)),
      );
    case ActionType.SETTINGS_INPUT_CHOSEN:
      return updated(
        model,
        dispatch(actions.settingsChooseInputRequested(action.device)),
      );
    case ActionType.SETTINGS_EXPORT_PRESSED:
      return updated(model, dispatch(actions.settingsExportDataRequested()));
    case ActionType.SETTINGS_IMPORT_PRESSED:
      return updated(model, Outgoing.pickBundle());
    case ActionType.SETTINGS_CLEAR_PRESSED:
      return updated({ ...model, confirmingClear: true });
    case ActionType.SETTINGS_CLEAR_CONFIRMED:
      return updated(
        { ...model, confirmingClear: false },
        dispatch(actions.settingsClearDataRequested()),
      );
    case ActionType.SETTINGS_CLEAR_CANCELLED:
      return updated({ ...model, confirmingClear: false });
    default:
      return updated(model);
  }
}

function assistantEffect(settings: Settings, effect: Effect): Effect {
  if (effect.type !== "dispatch") return effect;
  switch (effect.action.type) {
    case ActionType.SETTINGS_ASSISTANT_SAVE_ASSISTANT_REQUESTED:
      return dispatch(
        actions.settingsSaveSettingsRequested({
          ...settings,
          assistant: effect.action.assistant,
        }),
      );
    case ActionType.SETTINGS_ASSISTANT_SAVE_PASSWORD_REQUESTED:
      return dispatch(
        actions.settingsSaveAssistantPasswordRequested(effect.action.password),
      );
    case ActionType.SETTINGS_ASSISTANT_CHECK_CONNECTION_REQUESTED:
      return dispatch(actions.settingsCheckAssistantConnectionRequested());
    default:
      return effect;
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
