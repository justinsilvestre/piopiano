/** An on-screen piano keyboard, for playing without a MIDI instrument. */

import { modBy } from "#core/basics.ts";
import * as Note from "#state/ui/note.ts";

export type Config = Readonly<{
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  lowest: number;
  highest: number;
  highlighted: readonly number[];
}>;

/** The text on a key: its name on every C, and nothing on the others. */
export function keyLabel(midi: number): string {
  return modBy(12, midi) === 0 ? Note.name(midi) : "";
}
