import { timeAdvance } from "#web/excerpt-pickup.ts";
import { type Pitch, readPitch, staffOf } from "#web/excerpt-pitch.ts";

/** The letters that a key signature sharpens, in the order it adds them; flats are added in the reverse order. */
const SHARPS_ORDER = "FCGDAEB";

type Sounded = { note: Element; pitch: Pitch; staff: number };

/**
 * Removes printed accidentals that change nothing and cancel nothing:
 * the note's alteration is already the one in effect from the key signature and earlier notes on its staff in the measure,
 * and no note of the same letter in the measure or the measure before has a different alteration.
 * Such an accidental is usually a courtesy for something outside the excerpt.
 */
export function removeRedundantAccidentals(measures: Element[]) {
  let fifths = 0;
  let previous: Sounded[] = [];
  for (const measure of measures) {
    const key = measure.querySelector(":scope > attributes > key > fifths");
    if (key) fifths = Number(key.textContent);
    const sounded = soundedInOrder(measure);
    removeFromMeasure(sounded, previous, fifths);
    previous = sounded;
  }
}

function removeFromMeasure(
  sounded: Sounded[],
  previous: Sounded[],
  fifths: number,
) {
  const inEffect = new Map<string, number>();
  sounded.forEach(({ note, pitch, staff }, index) => {
    const place = `${staff}/${pitch.step}${pitch.octave}`;
    const expected = inEffect.get(place) ?? keyAlter(pitch.step, fifths);
    const cancels = [...previous, ...sounded.slice(0, index)].some(
      (other) =>
        other.pitch.step === pitch.step && other.pitch.alter !== pitch.alter,
    );
    if (pitch.alter === expected && !cancels)
      note.querySelector(":scope > accidental")?.remove();
    inEffect.set(place, pitch.alter);
  });
}

/** The measure's pitched notes, in the order they begin. */
function soundedInOrder(measure: Element): Sounded[] {
  const placed: (Sounded & { onset: number })[] = [];
  let position = 0;
  for (const child of measure.children) {
    const pitch = child.tagName === "note" ? readPitch(child) : null;
    const onset = child.querySelector(":scope > chord")
      ? (placed.at(-1)?.onset ?? position)
      : position;
    if (pitch)
      placed.push({ note: child, pitch, staff: staffOf(child), onset });
    position += timeAdvance(child);
  }
  return placed.sort((first, second) => first.onset - second.onset);
}

function keyAlter(step: string, fifths: number): number {
  const index = SHARPS_ORDER.indexOf(step);
  if (fifths > 0) return index < fifths ? 1 : 0;
  return 6 - index < -fifths ? -1 : 0;
}
