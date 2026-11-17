/** Where a step of the score's cursor lies: its time in whole notes from the start of the score, and the index of its measure in the score. */
export type CursorPlace = Readonly<{ time: number; measureIndex: number }>;

/** Whether the cursor reached one place from the one before it by moving straight on, without a jump such as a repeat or a skip over a first ending. */
export function followsOn(before: CursorPlace, after: CursorPlace): boolean {
  return (
    after.time > before.time &&
    after.measureIndex - before.measureIndex <= 1 &&
    after.measureIndex >= before.measureIndex
  );
}
