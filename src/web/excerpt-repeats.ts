/**
 * Turns every repeat barline into an ordinary barline, since an excerpt is played once.
 * A barline left with nothing else to show is removed.
 */
export function removeRepeats(measures: Element[]) {
  for (const measure of measures)
    for (const repeat of measure.querySelectorAll(
      ":scope > barline > repeat",
    )) {
      const barline = repeat.parentElement as Element;
      repeat.remove();
      barline.querySelector(":scope > bar-style")?.remove();
      if (barline.children.length === 0) barline.remove();
    }
}
