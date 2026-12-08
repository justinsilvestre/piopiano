/** Reads `number:count` pairs into the number of mistakes in each measure. */
export function parseMistakeMeasures(text: string): Map<number, number> {
  const counts = new Map<number, number>();
  for (const pair of text.split(",")) {
    const [number, count] = pair.split(":").map(Number);
    if (Number.isInteger(number) && Number.isInteger(count))
      counts.set(number as number, count as number);
  }
  return counts;
}
