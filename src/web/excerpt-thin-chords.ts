import { midiOf, readPitch, staffOf } from "#web/excerpt-pitch.ts";

/** Reduces every chord to its lowest and highest notes on each staff, so that the melody on top and the bass below remain. */
export function thinChords(measures: Element[]) {
  for (const measure of measures)
    for (const chord of chordsOf(measure)) thinChord(chord);
}

/** Groups a measure's notes into chords: each note with the `<chord/>` notes that follow it. */
function chordsOf(measure: Element): Element[][] {
  const chords: Element[][] = [];
  for (const note of measure.querySelectorAll(":scope > note")) {
    const isChordTone = note.querySelector(":scope > chord") !== null;
    const current = chords.at(-1);
    if (isChordTone && current) current.push(note);
    else chords.push([note]);
  }
  return chords;
}

function thinChord(chord: Element[]) {
  const staves = new Set(chord.map(staffOf));
  for (const staff of staves) {
    const pitched = chord
      .filter((note) => staffOf(note) === staff && readPitch(note))
      .sort((a, b) => sortingMidi(a) - sortingMidi(b));
    for (const inner of pitched.slice(1, -1)) inner.remove();
  }
  const remaining = chord.filter((note) => note.isConnected);
  remaining[0]?.querySelector(":scope > chord")?.remove();
}

function sortingMidi(note: Element): number {
  const pitch = readPitch(note);
  return pitch ? midiOf(pitch) : 0;
}
