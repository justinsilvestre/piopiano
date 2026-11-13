import { actions } from "#state/app/appAction.ts";
import {
  type Check,
  checkMessage,
  type Model,
  modelOptions,
  nonEmpty,
} from "#state/page/settingsAssistant.ts";
import type { Assistant } from "#state/settings/assistant.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { Choice } from "#view/ui/Choice.tsx";

/** The assistant's part of the settings screen. */
export function SettingsAssistant({
  password,
  assistant,
  model,
}: {
  password: string | undefined;
  assistant: Assistant;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  return (
    <section className="settings-group" aria-labelledby="assistant-heading">
      <h2 id="assistant-heading">Assistant</h2>
      <p>
        The assistant is a language model server of your own, such as Ollama. It
        fills in the details of pieces, such as the composer and genre. For this
        the app sends it the file name and the text a score file declares about
        itself, such as its title and the names printed on the page. It never
        sends the notes or your progress.
      </p>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={assistant.enabled}
          onChange={(event) =>
            dispatch(
              actions.settingsAssistantChanged({
                ...assistant,
                enabled: event.currentTarget.checked,
              }),
            )
          }
        />
        Use the assistant
      </label>
      {assistant.enabled ? (
        <Options password={password} assistant={assistant} model={model} />
      ) : null}
    </section>
  );
}

function Options({
  password,
  assistant,
  model,
}: {
  password: string | undefined;
  assistant: Assistant;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  return (
    <>
      <label>
        Server address
        <input
          type="url"
          value={assistant.serverUrl}
          placeholder="http://localhost:11434"
          onChange={(event) =>
            dispatch(
              actions.settingsAssistantChanged({
                ...assistant,
                serverUrl: event.currentTarget.value,
              }),
            )
          }
        />
      </label>
      <label>
        Username, if the server asks for one
        <input
          value={assistant.username}
          autoComplete="off"
          onChange={(event) =>
            dispatch(
              actions.settingsAssistantChanged({
                ...assistant,
                username: event.currentTarget.value,
              }),
            )
          }
        />
      </label>
      <PasswordControls password={password} model={model} />
      <div className="button-row">
        <button
          type="button"
          className="button"
          disabled={assistant.serverUrl.trim() === ""}
          onClick={() => dispatch(actions.settingsAssistantCheckPressed())}
        >
          Check connection
        </button>
        <span className="assistant-check" role="status">
          {checkMessage(model.check)}
        </span>
      </div>
      <Choice
        label="Model"
        options={modelOptions(assistant, model.check satisfies Check)}
        selected={nonEmpty(assistant.model)}
        onChoose={(chosen) =>
          dispatch(
            actions.settingsAssistantChanged({
              ...assistant,
              model: chosen ?? "",
            }),
          )
        }
      />
      <label className="checkbox">
        <input
          type="checkbox"
          checked={assistant.fillNewPieces}
          onChange={(event) =>
            dispatch(
              actions.settingsAssistantChanged({
                ...assistant,
                fillNewPieces: event.currentTarget.checked,
              }),
            )
          }
        />
        Fill in details of new pieces
      </label>
    </>
  );
}

/** Once a password is saved, only the fact that there is one is shown. */
function PasswordControls({
  password,
  model,
}: {
  password: string | undefined;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  const draft = model.passwordDraft;
  if (draft === undefined && password !== undefined)
    return (
      <div className="button-row">
        <span>A password is saved.</span>
        <button
          type="button"
          className="button button-quiet"
          onClick={() =>
            dispatch(actions.settingsAssistantPasswordChangePressed())
          }
        >
          Change password
        </button>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch(actions.settingsAssistantPasswordRemoved())}
        >
          Remove password
        </button>
      </div>
    );
  return (
    <form
      className="button-row password-form"
      onSubmit={(event) => {
        event.preventDefault();
        dispatch(actions.settingsAssistantPasswordSubmitted());
      }}
    >
      <label>
        Password, if the server asks for one
        <input
          type="password"
          autoComplete="new-password"
          value={draft ?? ""}
          onChange={(event) =>
            dispatch(
              actions.settingsAssistantPasswordTyped(event.currentTarget.value),
            )
          }
        />
      </label>
      <button type="submit" className="button" disabled={draft === undefined}>
        Save password
      </button>
      {password !== undefined ? (
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch(actions.settingsAssistantPasswordCancelled())}
        >
          Cancel
        </button>
      ) : null}
    </form>
  );
}
