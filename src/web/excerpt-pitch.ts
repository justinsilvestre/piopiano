/** A written pitch: a letter from C to B, the sharps (positive) or flats (negative) applied to it, and its octave. */
export type Pitch = { step: string; alter: number; octave: number };

export const LETTERS = "CDEFGAB";
const NATURAL_SEMITONES = [0, 2, 4, 5, 7, 9, 11];

/** Reads a note's written pitch, or `null` for a rest or an unpitched note. */
export function readPitch(note: Element): Pitch | null {
  const pitch = note.querySelector(":scope > pitch");
  if (!pitch) return null;
  const text = (name: string) =>
    pitch.querySelector(`:scope > ${name}`)?.textContent?.trim() ?? "";
  return {
    step: text("step"),
    alter: Number(text("alter") || 0),
    octave: Number(text("octave")),
  };
}

/** Replaces a note's written pitch, leaving out `<alter>` when the letter is natural. */
export function writePitch(note: Element, { step, alter, octave }: Pitch) {
  const pitch = note.querySelector(":scope > pitch");
  if (!pitch) return;
  const alterTag = alter === 0 ? "" : `<alter>${alter}</alter>`;
  pitch.innerHTML = `<step>${step}</step>${alterTag}<octave>${octave}</octave>`;
}

/** The MIDI number of a pitch, where middle C (C4) is 60. */
export function midiOf({ step, alter, octave }: Pitch): number {
  return (
    (octave + 1) * 12 + (NATURAL_SEMITONES[LETTERS.indexOf(step)] ?? 0) + alter
  );
}

/** Identifies a note's sounding pitch and staff, so that the two ends of a tie can be matched. */
export function pitchKey(note: Element): string {
  const pitch = readPitch(note);
  return `${pitch ? midiOf(pitch) : "rest"}/${staffOf(note)}`;
}

/** The staff a note or direction is written on, counting from 1 at the top. */
export function staffOf(element: Element): number {
  return Number(element.querySelector(":scope > staff")?.textContent ?? 1);
}
