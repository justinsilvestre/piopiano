/**
 * The checks of what the analysis screen draws, counted over the page state at every event of a passage:
 * bars of the Numerals row that are hidden and shown again, bars that change row, and rows that contradict each other.
 * Everything here is counted from plain lists of what was drawn; `label-free-screen-events.ts` reads them from the page.
 */

/** A bar of the Numerals row at one event: which reading it is, the row it is drawn in, and whether it reads several chords or one. */
export type DrawnBar = Readonly<{
  id: string;
  row: number;
  isOfSeveralChords: boolean;
}>;

/** A bar drawn at one event, missing at the next, with how long it had been drawn and whether it comes back. */
export type Hiding = Readonly<{
  /** The first event at which the bar is not drawn. */
  event: number;
  /** The events it was drawn at in the run before. */
  drawnFor: number;
  isShownNext: boolean;
  isShownLater: boolean;
}>;

/** A bar drawn at two events running, in another row at the second. */
export type RowMove = Readonly<{
  event: number;
  rows: number;
  isOfSeveralChords: boolean;
}>;

/** A run of events at which two rows contradict each other: its first event, its events, and its time in whole notes. */
export type Run = Readonly<{ start: number; events: number; time: number }>;

/** What a pair of rows say at one event: the bass the Voices row prefers, and the bass the followed numeral's inversion implies, as pitch classes. */
export type BassPair = Readonly<{
  voice: number | undefined;
  numeral: number | undefined;
}>;

/** What the Keys row and the followed numeral say at one event, as key names, and whether the numeral is excused from naming the followed key. */
export type KeyPair = Readonly<{
  followed: string | undefined;
  numeral: string | undefined;
  isExcused: boolean;
}>;

/** The bars hidden at an event and drawn at an earlier one, over the events given, by the event they are first missing at. */
export function hidingsOf(
  drawn: readonly (readonly DrawnBar[])[],
): readonly Hiding[] {
  const ids = drawn.map((bars) => new Set(bars.map((bar) => bar.id)));
  return ids.flatMap((now, event) =>
    [...(ids[event - 1] ?? [])]
      .filter((id) => !now.has(id))
      .map((id) => ({
        event,
        drawnFor: drawnRunBefore(ids, event, id),
        isShownNext: ids[event + 1]?.has(id) ?? false,
        isShownLater: ids.slice(event + 1).some((later) => later.has(id)),
      })),
  );
}

function drawnRunBefore(
  ids: readonly ReadonlySet<string>[],
  event: number,
  id: string,
): number {
  let run = 0;
  while (ids[event - 1 - run]?.has(id)) run++;
  return run;
}

/** The bars drawn in another row than at the event before. */
export function rowMovesOf(
  drawn: readonly (readonly DrawnBar[])[],
): readonly RowMove[] {
  return drawn.flatMap((bars, event) => {
    const before = new Map(
      (drawn[event - 1] ?? []).map((bar) => [bar.id, bar.row]),
    );
    return bars.flatMap((bar) => {
      const was = before.get(bar.id);
      return was === undefined || was === bar.row
        ? []
        : [
            {
              event,
              rows: Math.abs(bar.row - was),
              isOfSeveralChords: bar.isOfSeveralChords,
            },
          ];
    });
  });
}

/** The runs of events at which both rows give a bass and the two differ. */
export function bassDisagreementsOf(
  pairs: readonly BassPair[],
  lengths: readonly number[],
): readonly Run[] {
  return runsOf(
    pairs.map(
      ({ voice, numeral }) =>
        voice !== undefined && numeral !== undefined && voice !== numeral,
    ),
    lengths,
  );
}

/** The runs of events at which the numeral, not excused, names another key than the Keys row follows. */
export function keyDisagreementsOf(
  pairs: readonly KeyPair[],
  lengths: readonly number[],
): readonly Run[] {
  return runsOf(
    pairs.map(
      ({ followed, numeral, isExcused }) =>
        !isExcused &&
        followed !== undefined &&
        numeral !== undefined &&
        followed !== numeral,
    ),
    lengths,
  );
}

/** The runs of events that are in, each with its time given each event's length in whole notes. */
export function runsOf(
  isIn: readonly boolean[],
  lengths: readonly number[],
): readonly Run[] {
  const runs: Run[] = [];
  isIn.forEach((each, event) => {
    if (!each) return;
    const length = lengths[event] ?? 0;
    const last = runs.at(-1);
    if (isIn[event - 1] && last !== undefined)
      runs[runs.length - 1] = {
        ...last,
        events: last.events + 1,
        time: last.time + length,
      };
    else runs.push({ start: event, events: 1, time: length });
  });
  return runs;
}

/**
 * What a passage's screen shows at its events: the events the bars of several chords are drawn at in all, where they are hidden,
 * where bars change row, and the runs of events at which the rows contradict each other.
 */
export type ScreenFigures = Readonly<{
  barEvents: number;
  hidings: readonly Hiding[];
  rowMoves: readonly RowMove[];
  bassDisagreements: readonly Run[];
  keyDisagreements: readonly Run[];
}>;

/** The figures of what the screen drew at each event, given each event's length in whole notes. */
export function screenFiguresOf(
  screen: Readonly<{
    bars: readonly (readonly DrawnBar[])[];
    basses: readonly BassPair[];
    keys: readonly KeyPair[];
  }>,
  lengths: readonly number[],
): ScreenFigures {
  const ofSeveralChords = screen.bars.map((bars) =>
    bars.filter((bar) => bar.isOfSeveralChords),
  );
  return {
    barEvents: ofSeveralChords.reduce((sum, bars) => sum + bars.length, 0),
    hidings: hidingsOf(ofSeveralChords),
    rowMoves: rowMovesOf(screen.bars),
    bassDisagreements: bassDisagreementsOf(screen.basses, lengths),
    keyDisagreements: keyDisagreementsOf(screen.keys, lengths),
  };
}
