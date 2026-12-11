/** The measures a drag covers, from the lower of the pressed and last-reached measures to the higher, in score order. */
export function draggedRange(
  pressed: number,
  reached: number,
): readonly [number, number] {
  return [Math.min(pressed, reached), Math.max(pressed, reached)];
}
