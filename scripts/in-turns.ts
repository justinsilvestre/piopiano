/**
 * Works on the items `concurrency` at a time, and gives the results in the items' order.
 */
export async function inTurns<T, R>(
  items: T[],
  concurrency: number,
  work: (item: T, position: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const position = next++;
      results[position] = await work(items[position] as T, position);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

/**
 * Returns a function to call each time one of `total` pieces of work is done. It prints how many are done and the
 * time taken so far, at most every few seconds and once more when the last is done.
 */
export function startProgress(total: number, noun: string): () => void {
  const started = performance.now();
  let done = 0;
  let printed = started;
  return () => {
    done++;
    const now = performance.now();
    if (done < total && now - printed < 5000) return;
    printed = now;
    console.log(
      `${done} of ${total} ${noun} done, ${Math.round((now - started) / 1000)} s`,
    );
  };
}
