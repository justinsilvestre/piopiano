/** Integer division truncating towards zero. */
export function idiv(a: number, b: number): number {
  return (a / b) | 0;
}

/** The remainder with the sign of the divisor. */
export function modBy(divisor: number, n: number): number {
  const remainder = n % divisor;
  return remainder !== 0 && remainder < 0 !== divisor < 0
    ? remainder + divisor
    : remainder;
}

/** The remainder with the sign of the dividend. */
export function remainderBy(divisor: number, n: number): number {
  return n % divisor;
}

/** Keeps a number within a range. */
export function clamp(low: number, high: number, n: number): number {
  return n < low ? low : n > high ? high : n;
}

/** Reads a whole number written in base 10, with an optional sign; anything else gives `undefined`. */
export function stringToInt(text: string): number | undefined {
  return /^[+-]?\d+$/.test(text) ? Number(text) : undefined;
}

/** Reads a number; anything that is not entirely a number gives `undefined`. */
export function stringToFloat(text: string): number | undefined {
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(text)) return undefined;
  return Number(text);
}

/** Splits text on runs of whitespace, dropping empty words. */
export function words(text: string): string[] {
  return text.split(/\s+/).filter((word) => word !== "");
}

/** Every index at which `part` starts within `text`, including overlapping ones. */
export function indexes(part: string, text: string): number[] {
  if (part === "") return [];
  const found: number[] = [];
  for (
    let index = text.indexOf(part);
    index !== -1;
    index = text.indexOf(part, index + 1)
  )
    found.push(index);
  return found;
}

/** The whole numbers from `low` to `high`, both included. */
export function range(low: number, high: number): number[] {
  const numbers: number[] = [];
  for (let n = low; n <= high; n++) numbers.push(n);
  return numbers;
}
