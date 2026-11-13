/** The dialog shown while the user's own pieces are prepared, which keeps the rest of the app out of reach until they are ready. */

/** The title of the piece being prepared and how many pieces are left, counting it. */
export type Progress = Readonly<{
  current: string;
  left: number;
}>;

/** The progress of preparing the waiting pieces, given the id of the piece under analysis, if any, or `undefined` when no piece is waiting. */
export function progress(
  analysingId: string | undefined,
  waiting: readonly Readonly<{ id: string; title: string }>[],
): Progress | undefined {
  const [first] = waiting;
  if (first === undefined) return undefined;
  const current =
    analysingId === undefined
      ? first
      : (waiting.find((piece) => piece.id === analysingId) ?? first);
  return { current: current.title, left: waiting.length };
}
