/** The color that some score editors give a rest to hide it. */
const HIDDEN = "#FFFFFF";

/**
 * Removes the colors that a score's editor gave its notes and markings, so that an excerpt prints in black.
 * A white rest was meant to be invisible, so it is hidden instead.
 */
export function removeColors(measures: Element[]) {
  for (const measure of measures)
    for (const colored of measure.querySelectorAll("[color]")) {
      if (isHiddenRest(colored)) colored.setAttribute("print-object", "no");
      colored.removeAttribute("color");
    }
}

function isHiddenRest(element: Element): boolean {
  return (
    element.tagName === "note" &&
    element.querySelector(":scope > rest") !== null &&
    element.getAttribute("color")?.toUpperCase() === HIDDEN
  );
}
