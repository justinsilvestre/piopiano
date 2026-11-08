const BEAT_UNIT_QUARTERS: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  "16th": 0.25,
};

/**
 * Writes the tempo in effect at the start of a measure as a direction at its start,
 * unless that measure already states a tempo before its first note or the `earlier` measures state none.
 * The direction goes after the measure's leading `<attributes>`.
 */
export function writeTempoInEffect(earlier: Element[], measure: Element) {
  if (leadingElements(measure).some(isTempo)) return;
  const tempo = earlier
    .flatMap((each) => [...each.children])
    .filter(isTempo)
    .at(-1);
  const quarters = tempo && quartersPerMinute(tempo);
  if (!quarters) return;
  const direction = tempoDirection(measure.ownerDocument, quarters);
  const attributes = measure.querySelector(":scope > attributes");
  measure.insertBefore(
    direction,
    attributes ? attributes.nextSibling : measure.firstChild,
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

function isTempo(element: Element): boolean {
  return quartersPerMinute(element) !== null;
}

function soundOf(element: Element): Element | null {
  return element.tagName === "sound"
    ? element
    : element.querySelector(":scope > sound");
}

function leadingElements(measure: Element): Element[] {
  const children = [...measure.children];
  const firstNote = children.findIndex((child) => child.tagName === "note");
  return firstNote === -1 ? children : children.slice(0, firstNote);
}

function tempoDirection(doc: Document, quarters: number): Element {
  const direction = doc.createElement("direction");
  direction.setAttribute("placement", "above");
  const rounded = String(Math.round(quarters));
  direction.innerHTML = `<direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${rounded}</per-minute></metronome></direction-type><sound tempo="${quarters}"/>`;
  return direction;
}
