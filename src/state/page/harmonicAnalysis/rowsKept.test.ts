import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { usualRowsNeededAt } from "#state/page/harmonicAnalysis/expected.ts";
import { rowsNeededAt } from "#state/page/harmonicAnalysis/lanePlacement.ts";
import {
  LAST_EVENT,
  phrasesAnalysis,
} from "#state/page/harmonicAnalysis/phrasesForTest.ts";
import {
  noRowsKept,
  rowsKeptAt,
} from "#state/page/harmonicAnalysis/rowsKept.ts";

const analysis = engineClementiSonatina();

/** The rows kept once the cursor has stood on each of the events in turn. */
const keptAfter = (...eventIndexes: number[]) =>
  eventIndexes.reduce(
    (kept, eventIndex) => rowsKeptAt(analysis, eventIndex, undefined, kept),
    noRowsKept,
  );

describe("rowsKeptAt", () => {
  it("keeps as many rows in a lane as the note the cursor stands on needs", () => {
    expect(keptAfter(40).lanes.get("Key")).toBe(
      rowsNeededAt(analysis, 40, undefined).get("Key"),
    );
  });

  it("keeps the rows an earlier note needed when the cursor moves on", () => {
    const needed = (eventIndex: number) =>
      rowsNeededAt(analysis, eventIndex, undefined).get("Key") ?? 1;
    expect(keptAfter(40, 0).lanes.get("Key")).toBe(
      Math.max(needed(40), needed(0)),
    );
  });

  it("keeps as many rows of what is expected as the most likely way of hearing needs at the notes the cursor stood on", () => {
    expect(keptAfter(14, 20).expected).toBe(
      Math.max(
        usualRowsNeededAt(analysis, 14),
        usualRowsNeededAt(analysis, 20),
      ),
    );
  });

  it("keeps as many lines of a row drawn by lines as the notes the cursor stood on have", () => {
    expect(
      rowsKeptAt(phrasesAnalysis, LAST_EVENT, undefined, noRowsKept).lines.get(
        "Phrase",
      ),
    ).toBe(3);
  });

  it("keeps nothing for an event the analysis does not have yet", () => {
    expect(keptAfter(10_000)).toEqual(noRowsKept);
  });
});
