/** The key of a piece or section as shown to the user, marked when the user chose it. */

import type { ChosenKey, Key } from "#state/score/key.ts";
import * as KeyModule from "#state/score/key.ts";

/**
 * Names the key to use given the user's choice, if any, and the key the app worked out.
 * Gives "No key" when the user chose no key, and nothing when the app found no key and the user chose none.
 */
export function keyName(
  chosen: ChosenKey | undefined,
  workedOut: Key | undefined,
): string | undefined {
  if (chosen?.kind === "ChoseNoKey") return "No key";
  const shown = KeyModule.shown(chosen, workedOut);
  return shown === undefined ? undefined : KeyModule.name(shown);
}
