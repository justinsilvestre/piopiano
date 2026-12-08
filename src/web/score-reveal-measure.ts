/** The measure number in a `reveal-measure` value, such as 12 in `12@3`, or `undefined` when there is none. */
export function revealedMeasureNumber(value: string): number | undefined {
  const number = Number.parseInt(value.split("@")[0] ?? "", 10);
  return Number.isInteger(number) ? number : undefined;
}
