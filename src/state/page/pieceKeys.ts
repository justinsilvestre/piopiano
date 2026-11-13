/**
 * The keys the app works out for a piece and for ranges of its measures, kept so that each is
 * worked out once rather than every time the page is drawn.
 */
import type { Key } from "#state/score/key.ts";
import * as Keys from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Step } from "#state/score/step.ts";
import * as StepModule from "#state/score/step.ts";

/** `ranges` is keyed by `${first},${last}`; a range with no key holds `undefined`. */
export type WorkedOutKeys = Readonly<{
  piece: Key | undefined;
  ranges: ReadonlyMap<string, Key | undefined>;
}>;

export const empty: WorkedOutKeys = { piece: undefined, ranges: new Map() };

const rangeId = ([first, last]: readonly [number, number]): string =>
  `${first},${last}`;

/** Works out the key of the whole piece and of each of the given ranges of measures. */
export function workOut(
  steps: readonly Step[],
  ranges: readonly (readonly [number, number])[],
): WorkedOutKeys {
  return remember(steps, ranges, {
    piece: KeyFinding.ofPiece(steps),
    ranges: new Map(),
  });
}

/** Works out the keys of any of the given ranges that have not been worked out yet. */
export function remember(
  steps: readonly Step[],
  ranges: readonly (readonly [number, number])[],
  keys: WorkedOutKeys,
): WorkedOutKeys {
  const remembered = new Map(keys.ranges);
  for (const range of ranges) rememberRange(steps, range, remembered);
  return { ...keys, ranges: remembered };
}

function rememberRange(
  steps: readonly Step[],
  range: readonly [number, number],
  ranges: Map<string, Key | undefined>,
): void {
  if (!ranges.has(rangeId(range)))
    ranges.set(rangeId(range), keyOfRange(steps, range));
}

export function ofPiece(keys: WorkedOutKeys): Key | undefined {
  return keys.piece;
}

/** The key of an inclusive range of measures, worked out now if it has not been already. */
export function ofRange(
  steps: readonly Step[],
  range: readonly [number, number],
  keys: WorkedOutKeys,
): Key | undefined {
  return keys.ranges.has(rangeId(range))
    ? keys.ranges.get(rangeId(range))
    : keyOfRange(steps, range);
}

function keyOfRange(
  steps: readonly Step[],
  [first, last]: readonly [number, number],
): Key | undefined {
  return KeyFinding.ofSteps(StepModule.inSectionOnce(first, last, steps));
}

/** Whether a section's key differs from the piece's. When either has no key, there is no change to point out. */
export function isKeyChange(
  pieceKey: Key | undefined,
  sectionKey: Key | undefined,
): boolean {
  return (
    pieceKey !== undefined &&
    sectionKey !== undefined &&
    !Keys.isSameKey(pieceKey, sectionKey)
  );
}
