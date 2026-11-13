/**
 * Random identifiers for user data. They are 32 hexadecimal digits, long enough that records
 * created on different devices never collide when bundles are merged.
 */
import * as Random from "#core/random.ts";

export const generator: Random.Generator<string> = (seed) =>
  Random.map(
    (digits: string[]) => digits.join(""),
    Random.list(32, hexDigit),
  )(seed);

const hexDigit: Random.Generator<string> = Random.map(
  (n) => "0123456789abcdef".slice(n, n + 1)[0] ?? "0",
  Random.int(0, 15),
);
