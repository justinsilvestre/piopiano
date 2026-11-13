/** Notes as they are shown to the user, given as MIDI note numbers. Middle C is 60. */

import { idiv, modBy } from "#core/basics.ts";

const names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

/** A note's letter name and octave, such as "C♯4". */
export function name(midi: number): string {
  return `${names[modBy(12, midi)] ?? "?"}${idiv(midi, 12) - 1}`;
}

/** Whether a note is played on a black key. */
export function isBlack(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(modBy(12, midi));
}
