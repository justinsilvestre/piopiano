import { idiv, modBy } from "#core/basics.ts";
import { map2, sum } from "#core/list.ts";

/**
 * A set of MIDI numbers kept as bits, which joins two sets far faster than `Set` does.
 *
 * One word of 30 bits for each 30 MIDI numbers from 0.
 */
export type Pitches = readonly number[];

const bitsPerWord = 30;

export const empty = [0, 0, 0, 0, 0] satisfies Pitches;

export function fromList(midis: readonly number[]): Pitches {
  let pitches: Pitches = empty;
  for (const midi of midis) pitches = insert(midi, pitches);
  return pitches;
}

function insert(midi: number, words: Pitches): Pitches {
  return words.map((value, word) =>
    ifWord(word, midi, value | bitOf(midi), value),
  );
}

function ifWord(
  word: number,
  midi: number,
  changed: number,
  value: number,
): number {
  return word === idiv(midi, bitsPerWord) ? changed : value;
}

function bitOf(midi: number): number {
  return 1 << modBy(bitsPerWord, midi);
}

export function union(a: Pitches, b: Pitches): Pitches {
  return map2((x, y) => x | y, a, b);
}

export function member(midi: number, words: Pitches): boolean {
  const value = words[Math.max(0, idiv(midi, bitsPerWord))];
  return value !== undefined && (value & bitOf(midi)) !== 0;
}

export function size(words: Pitches): number {
  return sum(words.map(countBits));
}

function countBits(value: number): number {
  let count = 0;
  let remaining = value;
  while (remaining !== 0) {
    count++;
    remaining &= remaining - 1;
  }
  return count;
}
