const SUDDEN_ACCENTS = [
  "sf",
  "sfp",
  "sfpp",
  "sfz",
  "sfzp",
  "sffz",
  "fz",
  "rf",
  "rfz",
];

/**
 * Removes pedal marks, sudden accents such as sf and sfz, chord symbols, and first and second endings.
 * Ordinary dynamics, hairpins, tempo, words, and the barlines that carry endings stay.
 */
export function removeUnreadMarks(measures: Element[]) {
  for (const measure of measures) {
    for (const element of measure.querySelectorAll(
      ":scope > harmony, :scope > barline > ending, :scope > direction > direction-type > pedal",
    ))
      element.remove();
    for (const direction of measure.querySelectorAll(":scope > direction")) {
      removeSuddenAccents(direction);
      removeIfNothingLeft(direction);
    }
  }
}

function removeSuddenAccents(direction: Element) {
  for (const dynamics of direction.querySelectorAll(
    ":scope > direction-type > dynamics",
  )) {
    for (const child of [...dynamics.children])
      if (SUDDEN_ACCENTS.includes(child.tagName)) child.remove();
    if (dynamics.children.length === 0) dynamics.remove();
  }
}

/** Removes a direction left with nothing to show, unless its sound still states something such as a tempo. */
export function removeIfNothingLeft(direction: Element) {
  for (const type of direction.querySelectorAll(":scope > direction-type"))
    if (type.children.length === 0) type.remove();
  if (direction.querySelector(":scope > direction-type")) return;
  const sound = direction.querySelector(":scope > sound");
  sound?.removeAttribute("dynamics");
  if (!sound || sound.attributes.length === 0) direction.remove();
}
