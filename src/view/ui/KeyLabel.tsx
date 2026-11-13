import type { ChosenKey, Key } from "#state/score/key.ts";
import { keyName } from "#state/ui/keyLabel.ts";

/**
 * Shows the key to use given the user's choice, if any, and the key the app worked out.
 * A choice of no key is shown as such; when the app found no key and the user chose none, shows nothing.
 */
export function KeyLabel({
  chosen,
  workedOut,
}: {
  chosen: ChosenKey | undefined;
  workedOut: Key | undefined;
}) {
  const name = keyName(chosen, workedOut);
  if (name === undefined) return null;
  return (
    <span className="key-label">
      {name}
      {chosen !== undefined && (
        <>
          {" "}
          <span className="key-chosen">(your choice)</span>
        </>
      )}
    </span>
  );
}
