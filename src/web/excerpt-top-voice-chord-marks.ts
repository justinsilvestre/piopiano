/**
 * Gives a kept note the articulations and fermata written on the other notes of its chord, which a chord's notes share,
 * so that a mark written on a note that is left out is not lost.
 */
export function takeChordMarks(kept: Element, starting: Element[]) {
  const voice = voiceOf(kept);
  for (const other of starting)
    if (other !== kept && voiceOf(other) === voice) {
      for (const mark of other.querySelectorAll(
        ":scope > notations > articulations > *",
      ))
        addMissing(container(kept, "articulations"), mark);
      for (const fermata of other.querySelectorAll(
        ":scope > notations > fermata",
      ))
        addMissing(container(kept), fermata);
    }
}

function addMissing(parent: Element, mark: Element) {
  if (!parent.querySelector(`:scope > ${mark.tagName}`))
    parent.append(mark.cloneNode(true));
}

/** The kept note's `<notations>`, or the element of the given name within it, made when missing. */
function container(note: Element, name?: string): Element {
  const notations = childOrNew(note, "notations");
  return name ? childOrNew(notations, name) : notations;
}

function childOrNew(parent: Element, name: string): Element {
  const existing = parent.querySelector(`:scope > ${name}`);
  if (existing) return existing;
  const made = parent.ownerDocument.createElement(name);
  if (name === "notations") {
    const after = parent.querySelector(":scope > :is(lyric, play, listen)");
    parent.insertBefore(made, after);
  } else parent.append(made);
  return made;
}

function voiceOf(note: Element): string {
  return note.querySelector(":scope > voice")?.textContent ?? "1";
}
