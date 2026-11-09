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
 * Removes pedal marks, sudden accents such as sf and sfz, chord symbols, first and second endings,
 * and technical marks other than fingering, such as string numbers and bowings, which are written for other instruments.
 * Ordinary dynamics, hairpins, tempo, words, fingering, and the barlines that carry endings stay.
 */
export function removeUnreadMarks(measures: Element[]) {
  for (const measure of measures) {
    removeNonPianoTechnique(measure);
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

function removeNonPianoTechnique(measure: Element) {
  for (const technical of measure.querySelectorAll(
    ":scope > note > notations > technical",
  )) {
    for (const mark of [...technical.children])
      if (mark.tagName !== "fingering") mark.remove();
    const notations = technical.parentElement as Element;
    if (technical.children.length === 0) technical.remove();
    if (notations.children.length === 0) notations.remove();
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
