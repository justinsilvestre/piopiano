import type { Box } from "#web/score-ghost-surroundings.ts";

/** An accidental drawn before a ghost: its sign, the width it takes, and the gap left between it and the head. */
type GhostAccidental = Readonly<{ sign: string; width: number; gap: number }>;

/**
 * The elements that draw one ghost note head in `box`: the head, its accidental, if any, and its ledger lines,
 * each a line as thick as `ledgerThickness` with its middle at one of `ledgerMiddles`, in pixels from the top of the score sheet.
 * `isWrong` draws them in the color of wrong notes.
 */
export function ghostElements(
  box: Box,
  isWrong: boolean,
  accidental: GhostAccidental | undefined,
  ledger: Readonly<{ middles: readonly number[]; thickness: number }>,
): HTMLElement[] {
  const head = placed(document.createElement("div"), box);
  head.className = "score-sheet-ghost";
  const elements: HTMLElement[] = [head];
  if (accidental) elements.push(accidentalElement(box, accidental));
  for (const middle of ledger.middles)
    elements.push(ledgerElement(box, middle, ledger.thickness));
  for (const element of elements) element.classList.toggle("is-wrong", isWrong);
  return elements;
}

function accidentalElement(box: Box, accidental: GhostAccidental): HTMLElement {
  const element = placed(document.createElement("span"), {
    left: box.left - accidental.gap - accidental.width,
    top: box.top,
    width: accidental.width,
    height: box.height,
  });
  element.className = "score-sheet-ghost-accidental";
  element.textContent = accidental.sign;
  element.style.fontSize = `${box.height * 1.9}px`;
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
