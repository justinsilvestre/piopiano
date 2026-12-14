import type { Box } from "#web/score-ghost-surroundings.ts";

/** The font size of a ghost's accidental, as a multiple of its width. */
const FONT_PER_WIDTH = 1.9 / 0.8;

/** An accidental drawn before a ghost: its sign, and where it begins and how wide it is, in pixels. */
type GhostAccidental = Readonly<{ sign: string; left: number; width: number }>;

/** Whether a ghost is drawn in the color of wrong notes, and whether it is drawn over a note of the score. */
type GhostLook = Readonly<{ isWrong: boolean; isOverNote: boolean }>;

/**
 * The elements that draw one ghost note head in `box`: the head, its accidental, if any, and its ledger lines,
 * each a line as thick as `ledgerThickness` with its middle at one of `ledgerMiddles`, in pixels from the top of the score sheet.
 * A ghost that `isWrong` is drawn in the color of wrong notes, and one `isOverNote` lets the note beneath it show through.
 */
export function ghostElements(
  box: Box,
  { isWrong, isOverNote }: GhostLook,
  accidental: GhostAccidental | undefined,
  ledger: Readonly<{ middles: readonly number[]; thickness: number }>,
): HTMLElement[] {
  const head = placed(document.createElement("div"), box);
  head.className = "score-sheet-ghost";
  head.classList.toggle("is-over-note", isOverNote);
  const elements: HTMLElement[] = [head];
  if (accidental) elements.push(accidentalElement(box, accidental));
  for (const middle of ledger.middles)
    elements.push(ledgerElement(box, middle, ledger.thickness));
  for (const element of elements) element.classList.toggle("is-wrong", isWrong);
  return elements;
}

function accidentalElement(box: Box, accidental: GhostAccidental): HTMLElement {
  const element = placed(document.createElement("span"), {
    left: accidental.left,
    top: box.top,
    width: accidental.width,
    height: box.height,
  });
  element.className = "score-sheet-ghost-accidental";
  element.textContent = accidental.sign;
  element.style.fontSize = `${accidental.width * FONT_PER_WIDTH}px`;
  return element;
}

/** A ledger line reaching a little beyond the head on either side. */
function ledgerElement(
  box: Box,
  middle: number,
  thickness: number,
): HTMLElement {
  const reach = box.width * 0.3;
  const element = placed(document.createElement("div"), {
    left: box.left - reach,
    top: middle - thickness / 2,
    width: box.width + 2 * reach,
    height: thickness,
  });
  element.className = "score-sheet-ghost-ledger";
  return element;
}

function placed<Element extends HTMLElement>(
  element: Element,
  box: Box,
): Element {
  element.style.left = `${box.left}px`;
  element.style.top = `${box.top}px`;
  element.style.width = `${box.width}px`;
  element.style.height = `${box.height}px`;
  return element;
}
