import { staffOf } from "#web/excerpt-pitch.ts";

/**
 * Tidies the voices of each staff once the excerpt's notes are settled.
 * On a staff where some voice plays, the rests of a voice that plays no note there are removed, keeping later elements in place.
 * On a staff left with a single voice, stem directions and the places written for rests are removed, so that the renderer chooses them for the notes as they now stand,
 * and hidden rests are shown outside a pickup, since no other voice fills their time.
 */
export function tidyVoices(measures: Element[]) {
  for (const measure of measures) {
    const notes = [...measure.querySelectorAll(":scope > note")];
    for (const staff of new Set(notes.map(staffOf))) {
      const onStaff = notes.filter((note) => staffOf(note) === staff);
      removeSilentVoices(onStaff);
      if (voicesOf(onStaff.filter((note) => note.isConnected)).size === 1)
        freeSingleVoice(onStaff, measure.getAttribute("implicit") === "yes");
    }
  }
}

function removeSilentVoices(onStaff: Element[]) {
  const playing = voicesOf(onStaff.filter((note) => !isRest(note)));
  if (playing.size === 0) return;
  for (const note of onStaff)
    if (!playing.has(voiceOf(note))) replaceWithForward(note);
}

/** Puts a move forward in time of the rest's length in its place, so that the elements after it keep their places. */
function replaceWithForward(rest: Element) {
  const forward = rest.ownerDocument.createElement("forward");
  const duration = rest.querySelector(":scope > duration");
  if (duration) forward.append(duration);
  rest.replaceWith(forward);
}

function freeSingleVoice(onStaff: Element[], isPickup: boolean) {
  for (const note of onStaff) {
    const stem = note.querySelector(":scope > stem");
    if (stem && stem.textContent !== "none") stem.remove();
    for (const place of note.querySelectorAll(
      ":scope > rest > :is(display-step, display-octave)",
    ))
      place.remove();
    if (isRest(note) && !isPickup) note.removeAttribute("print-object");
  }
}

function voicesOf(notes: Element[]): Set<string> {
  return new Set(notes.map(voiceOf));
}

function voiceOf(note: Element): string {
  return note.querySelector(":scope > voice")?.textContent ?? "1";
}

function isRest(note: Element): boolean {
  return note.querySelector(":scope > rest") !== null;
}
