/**
 * Rewrites the parts so that they all count durations in one division of the quarter note:
 * the least common multiple of every division they state.
 */
export function useCommonDivisions(parts: Element[]) {
  const stated = parts.flatMap((part) => [
    ...part.querySelectorAll(":scope > measure > attributes > divisions"),
  ]);
  const common = stated
    .map((divisions) => Number(divisions.textContent))
    .filter((divisions) => divisions > 0)
    .reduce(leastCommonMultiple, 1);
  for (const part of parts) scaleDurations(part, common);
  for (const divisions of stated) divisions.textContent = String(common);
}

/** Multiplies every duration and offset by the ratio between the common division and the one in effect where it is written. */
function scaleDurations(part: Element, common: number) {
  let factor = common;
  for (const measure of part.querySelectorAll(":scope > measure"))
    for (const child of measure.children) {
      const divisions = Number(
        child.querySelector(":scope > divisions")?.textContent,
      );
      if (child.tagName === "attributes" && divisions > 0)
        factor = common / divisions;
      for (const amount of child.querySelectorAll("duration, offset"))
        amount.textContent = String(Number(amount.textContent) * factor);
    }
}

function leastCommonMultiple(a: number, b: number): number {
  return (a * b) / greatestCommonDivisor(a, b);
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}
