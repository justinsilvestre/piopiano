import clsx from "clsx";
import type { ReactNode } from "react";
import { actions } from "#state/app/appAction.ts";
import type * as Midi from "#state/midi.ts";
import {
  inputChosen,
  type Model,
  soundOutputFromValue,
} from "#state/page/settings.ts";
import type { Session } from "#state/session.ts";
import type { Appearance, Settings as SettingsData } from "#state/settings.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { SettingsAssistant } from "#view/page/SettingsAssistant.tsx";
import { SettingsNoteColors } from "#view/page/SettingsNoteColors.tsx";

const appearances = [
  ["System", "System"],
  ["Light", "Light"],
  ["Dark", "Dark"],
] as const satisfies readonly (readonly [Appearance, string])[];

/** The settings screen: instrument and sound preferences, appearance, the assistant, and data export, import, and deletion. */
export function Settings({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  const settings = session.data.settings;
  return (
    <main className="page page-settings">
      <header className="page-header">
        <a className="button button-quiet" href="/">
          ← Home
        </a>
        <h1>Settings</h1>
      </header>
      <InstrumentGroup midi={session.midi} settings={settings} />
      <section className="settings-group">
        <h2>Appearance</h2>
        {/* biome-ignore lint/a11y/useSemanticElements: the buttons are a group, not form controls */}
        <div className="segmented" role="group" aria-label="Appearance">
          {appearances.map(([appearance, label]) => (
            <button
              key={appearance}
              type="button"
              className={clsx("button", {
                "button-selected": settings.appearance === appearance,
              })}
              {...Aria.pressed(settings.appearance === appearance)}
              onClick={() =>
                dispatch(
                  actions.settingsSettingsChanged({ ...settings, appearance }),
                )
              }
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <SettingsNoteColors settings={settings} />
      <SettingsAssistant
        password={session.assistantPassword}
        assistant={settings.assistant}
        model={model.assistant}
      />
      <section className="settings-group">
        <h2>Your data</h2>
        <p>
          Everything is stored on this device. Export a bundle to back it up or
          move it to another device.
        </p>
        <div className="button-row">
          <button
            type="button"
            className="button button-primary"
            onClick={() => dispatch(actions.settingsExportPressed())}
          >
            Export bundle
          </button>
          <button
            type="button"
            className="button"
            onClick={() => dispatch(actions.settingsImportPressed())}
          >
            Import bundle
          </button>
        </div>
        <ClearControls model={model} />
      </section>
    </main>
  );
}

function InstrumentGroup({
  midi,
  settings,
}: {
  midi: Midi.State;
  settings: SettingsData;
}) {
  const dispatch = useAppDispatch();
  const { soundOutput } = settings;
  const outputValue =
    soundOutput.kind === "MidiOutput" &&
    midi.outputs.some((device) => device.id === soundOutput.value)
      ? `midi:${soundOutput.value}`
      : "synth";
  return (
    <section className="settings-group">
      <h2>Instrument</h2>
      <MidiStatus midi={midi} />
      <label>
        MIDI input
        <select
          value={
            midi.inputs.some((device) => device.id === midi.activeInputId)
              ? midi.activeInputId
              : (midi.inputs[0]?.id ?? "")
          }
          disabled={midi.inputs.length === 0}
          onChange={(event) => {
            const chosen = inputChosen(midi, event.currentTarget.value);
            if (chosen !== undefined) dispatch(chosen);
          }}
        >
          {midi.inputs.map((device) => (
            <option key={device.id} value={device.id}>
              {device.name}
            </option>
          ))}
        </select>
      </label>
      <RememberedInputs settings={settings} />
      <label>
        Sound output
        <select
          value={outputValue}
          onChange={(event) =>
            dispatch(
              actions.settingsSettingsChanged({
                ...settings,
                soundOutput: soundOutputFromValue(event.currentTarget.value),
              }),
            )
          }
        >
          <option value="synth">Built-in sound</option>
          {midi.outputs.map((device) => (
            <option key={device.id} value={`midi:${device.id}`}>
              {device.name}
            </option>
          ))}
        </select>
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={settings.hearOwnNotes}
          onChange={(event) =>
            dispatch(
              actions.settingsSettingsChanged({
                ...settings,
                hearOwnNotes: event.currentTarget.checked,
              }),
            )
          }
        />
        Sound the notes I play while practicing
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={settings.playOtherHand}
          onChange={(event) =>
            dispatch(
              actions.settingsSettingsChanged({
                ...settings,
                playOtherHand: event.currentTarget.checked,
              }),
            )
          }
        />
        Play the other hand when I practice one hand
      </label>
    </section>
  );
}

function MidiStatus({ midi }: { midi: Midi.State }) {
  return <p className="midi-status">{midiStatusText(midi)}</p>;
}

function midiStatusText(midi: Midi.State): ReactNode {
  if (!midi.supported)
    return "This browser does not offer MIDI access. On iOS, the app build with its own MIDI bridge is needed; on desktop, use Chrome, Edge, or Firefox.";
  if (midi.error !== undefined) return `MIDI is unavailable: ${midi.error}`;
  if (midi.inputs.length === 0)
    return "No MIDI instrument is connected. Plug one in and it will appear here.";
  return `${midi.inputs.length} MIDI input(s) connected.`;
}

/** The inputs the user has chosen, most recent first, each of which can be forgotten. */
function RememberedInputs({ settings }: { settings: SettingsData }) {
  const dispatch = useAppDispatch();
  if (settings.preferredInputs.length === 0) return null;
  return (
    <div className="remembered-inputs">
      <p>
        Inputs you have chosen, most recent first. The app listens to the first
        one that is connected.
      </p>
      <ol>
        {settings.preferredInputs.map((name) => (
          <li key={name}>
            <span>{name}</span>
            <button
              type="button"
              className="button button-quiet"
              aria-label={`Forget ${name}`}
              onClick={() =>
                dispatch(
                  actions.settingsSettingsChanged({
                    ...settings,
                    preferredInputs: settings.preferredInputs.filter(
                      (input) => input !== name,
                    ),
                  }),
                )
              }
            >
              Forget
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ClearControls({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  if (model.confirmingClear)
    return (
      <div className="button-row">
        <span>This removes every piece and all progress from this device.</span>
        <button
          type="button"
          className="button button-danger"
          onClick={() => dispatch(actions.settingsClearConfirmed())}
        >
          Delete everything
        </button>
        <button
          type="button"
          className="button"
          onClick={() => dispatch(actions.settingsClearCancelled())}
        >
          Cancel
        </button>
      </div>
    );
  return (
    <button
      type="button"
      className="button button-quiet"
      onClick={() => dispatch(actions.settingsClearPressed())}
    >
      Delete all data…
    </button>
  );
}
