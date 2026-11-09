const BEAT_UNIT_QUARTERS: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  "16th": 0.25,
};

/**
 * Removes every tempo the measures state, printed or for playback, and writes the given tempo at the start of the first one
 * as a quarter-note metronome mark, after its leading `<attributes>`.
 * Words such as "Allegro" are removed only when they share a direction with a tempo.
 */
export function replaceTempos(measures: Element[], quarters: number) {
  for (const measure of measures) removeTempos(measure);
  const first = measures[0];
  if (!first) return;
  const attributes = first.querySelector(":scope > attributes");
  first.insertBefore(
    tempoDirection(first.ownerDocument, quarters),
    attributes ? attributes.nextSibling : first.firstChild,
  );
}

/** Reads the tempo an element states, in quarter notes per minute, preferring its playback tempo to its printed mark. */
export function quartersPerMinute(element: Element): number | null {
  const sound = Number(soundOf(element)?.getAttribute("tempo") ?? Number.NaN);
  if (sound > 0) return sound;
  const metronome = element.querySelector("metronome");
  const unit = metronome?.querySelector(":scope > beat-unit")?.textContent;
  const perMinute = Number(
    metronome?.querySelector(":scope > per-minute")?.textContent,
  );
  const dotted = metronome?.querySelector(":scope > beat-unit-dot") ? 1.5 : 1;
  const quarters = (BEAT_UNIT_QUARTERS[unit ?? ""] ?? 0) * dotted * perMinute;
  return quarters > 0 ? quarters : null;
}

function removeTempos(measure: Element) {
  for (const direction of measure.querySelectorAll(":scope > direction"))
    if (quartersPerMinute(direction) !== null) removeTempoFrom(direction);
  for (const sound of measure.querySelectorAll(":scope > sound"))
    removePlaybackTempo(sound);
}

function removeTempoFrom(direction: Element) {
  const types = direction.querySelectorAll(":scope > direction-type");
  for (const type of types)
    if (type.querySelector(":scope > :is(metronome, words)")) type.remove();
  const sound = soundOf(direction);
  if (sound) removePlaybackTempo(sound);
  if (!direction.querySelector(":scope > direction-type")) direction.remove();
}

/** Removes a sound's tempo, and the sound itself when it said nothing else. */
function removePlaybackTempo(sound: Element) {
  sound.removeAttribute("tempo");
  if (sound.attributes.length === 0 && sound.children.length === 0)
    sound.remove();
}

function soundOf(element: Element): Element | null {
  return element.tagName === "sound"
    ? element
    : element.querySelector(":scope > sound");
}

function tempoDirection(doc: Document, quarters: number): Element {
  const direction = doc.createElement("direction");
  direction.setAttribute("placement", "above");
  const rounded = String(Math.round(quarters));
  direction.innerHTML = `<direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${rounded}</per-minute></metronome></direction-type><sound tempo="${quarters}"/>`;
  return direction;
}
