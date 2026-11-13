import type { ChosenKey, Key } from "#state/score/key.ts";
import * as KeyModule from "#state/score/key.ts";
import { fromValue, keysFor, toValue } from "#state/ui/keyPicker.ts";

/** Shows the picker with a visible label, the key the app worked out, and the user's current choice. */
export function KeyPicker({
  label,
  workedOut,
  chosen,
  onChoose,
}: {
  label: string;
  workedOut: Key | undefined;
  chosen: ChosenKey | undefined;
  onChoose: (chosen: ChosenKey | undefined) => void;
}) {
  const keys = keysFor(chosen);
  return (
    <label className="key-picker">
      {label}
      <select
        aria-label={label}
        value={toValue(chosen)}
        onChange={(event) =>
          onChoose(fromValue(keys, event.currentTarget.value))
        }
      >
        <option value="">{workedOutLabel(workedOut)}</option>
        <option value="none">No key</option>
        {keys.map((key) => (
          <option key={KeyModule.name(key)} value={KeyModule.name(key)}>
            {KeyModule.name(key)}
          </option>
        ))}
      </select>
    </label>
  );
}

function workedOutLabel(workedOut: Key | undefined): string {
  return `Worked out by the app${workedOut === undefined ? "" : ` (${KeyModule.name(workedOut)})`}`;
}
