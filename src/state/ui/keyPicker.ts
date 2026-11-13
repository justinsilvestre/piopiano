/**
 * Choosing the key of a piece or section: the key the app works out, no key, or any major or minor key.
 */

import { member } from "#core/list.ts";
import type { ChosenKey, Key } from "#state/score/key.ts";
import * as KeyModule from "#state/score/key.ts";

/** The keys to offer: every major and minor key, and the chosen key too if it is not one of those. */
export function keysFor(chosen: ChosenKey | undefined): readonly Key[] {
  if (chosen?.kind !== "ChoseKey") return KeyModule.choices;
  const key = { tonic: chosen.tonic, mode: chosen.mode };
  return member(key, KeyModule.choices)
    ? KeyModule.choices
    : [...KeyModule.choices, key];
}

/** The value of the option for a choice: empty for the app's own key, `"none"` for no key, and otherwise the key's name. */
export function toValue(chosen: ChosenKey | undefined): string {
  if (chosen === undefined) return "";
  if (chosen.kind === "ChoseNoKey") return "none";
  return KeyModule.name(chosen);
}

/** The choice an option's value stands for, among the given keys. An unknown value stands for the app's own key. */
export function fromValue(
  keys: readonly Key[],
  value: string,
): ChosenKey | undefined {
  if (value === "none") return { kind: "ChoseNoKey" };
  const key = keys.find((candidate) => KeyModule.name(candidate) === value);
  return key === undefined
    ? undefined
    : { kind: "ChoseKey", tonic: key.tonic, mode: key.mode };
}
