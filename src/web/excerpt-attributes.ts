/** The divisions, key, time, staff count, and clefs in effect at a point of a part. */
export type AttributesInEffect = {
  divisions: number;
  key: Element | null;
  time: Element | null;
  staves: number | null;
  clefs: Map<number, Element>;
};

const CARRIED_CHILDREN = ["divisions", "key", "time", "staves", "clef"];
const TIMED_ELEMENTS = new Set(["note", "backup", "forward"]);

/**
 * Writes into a measure a single `<attributes>` element stating everything in effect at its start,
 * including what was set in the `earlier` measures, and returns what it wrote.
 * When no time signature was ever stated, it writes 4/4, which is what the app assumes when reading such a score.
 */
export function writeAttributesInEffect(
  earlier: Element[],
  measure: Element,
): AttributesInEffect {
  const leading = leadingAttributes(measure);
  const stated = [...earlier.flatMap(allAttributes), ...leading].reduce(
    applyAttributes,
    emptyState(),
  );
  const state = {
    ...stated,
    time: stated.time ?? commonTime(measure.ownerDocument),
  };
  const written = attributesElement(measure.ownerDocument, state, leading);
  for (const attributes of leading) attributes.remove();
  measure.insertBefore(written, measure.firstChild);
  return state;
}

/** Removes the cut-time symbol from the measures' time signatures, so that they print as numbers. */
export function removeCutTimeSymbols(measures: Element[]) {
  for (const measure of measures)
    for (const time of measure.querySelectorAll('time[symbol="cut"]'))
      time.removeAttribute("symbol");
}

/** The length of a full measure, in divisions of a quarter note, under the time signature in effect. */
export function measureLength(state: AttributesInEffect): number | null {
  const time = state.time;
  const beats = time?.querySelector(":scope > beats")?.textContent ?? "";
  const beatType = Number(
    time?.querySelector(":scope > beat-type")?.textContent,
  );
  const beatCount = beats
    .split("+")
    .reduce((sum, part) => sum + Number(part), 0);
  const length = (beatCount * state.divisions * 4) / beatType;
  return Number.isFinite(length) && length > 0 ? length : null;
}

function emptyState(): AttributesInEffect {
  return {
    divisions: 1,
    key: null,
    time: null,
    staves: null,
    clefs: new Map(),
  };
}

function allAttributes(measure: Element): Element[] {
  return [...measure.querySelectorAll(":scope > attributes")];
}

/** The `<attributes>` elements that come before the first note of a measure, and so apply from its start. */
function leadingAttributes(measure: Element): Element[] {
  const children = [...measure.children];
  const firstTimed = children.findIndex((child) =>
    TIMED_ELEMENTS.has(child.tagName),
  );
  const leading = firstTimed === -1 ? children : children.slice(0, firstTimed);
  return leading.filter((child) => child.tagName === "attributes");
}

function applyAttributes(
  state: AttributesInEffect,
  attributes: Element,
): AttributesInEffect {
  const child = (name: string) => attributes.querySelector(`:scope > ${name}`);
  const divisions = Number(child("divisions")?.textContent);
  const staves = Number(child("staves")?.textContent);
  const clefs = new Map(state.clefs);
  for (const clef of attributes.querySelectorAll(":scope > clef"))
    clefs.set(Number(clef.getAttribute("number") ?? 1), clef);
  return {
    divisions: divisions > 0 ? divisions : state.divisions,
    key: child("key") ?? state.key,
    time: child("time") ?? state.time,
    staves: staves > 0 ? staves : state.staves,
    clefs,
  };
}

function attributesElement(
  doc: Document,
  state: AttributesInEffect,
  leading: Element[],
): Element {
  const attributes = doc.createElement("attributes");
  const append = (element: Element | null | undefined) => {
    if (element) attributes.append(element.cloneNode(true));
  };
  attributes.append(textElement(doc, "divisions", String(state.divisions)));
  append(state.key);
  append(state.time);
  if (state.staves !== null)
    attributes.append(textElement(doc, "staves", String(state.staves)));
  const clefNumbers = [...state.clefs.keys()].sort((a, b) => a - b);
  for (const number of clefNumbers) append(state.clefs.get(number));
  for (const extra of leading.flatMap((element) => [...element.children]))
    if (!CARRIED_CHILDREN.includes(extra.tagName)) append(extra);
  return attributes;
}

function commonTime(doc: Document): Element {
  const time = doc.createElement("time");
  time.append(
    textElement(doc, "beats", "4"),
    textElement(doc, "beat-type", "4"),
  );
  return time;
}

function textElement(doc: Document, name: string, text: string): Element {
  const element = doc.createElement(name);
  element.textContent = text;
  return element;
}
