import { describe, expect, it } from "vitest";
import { subtractedSpans } from "#state/page/harmonicAnalysis/timeSpans.ts";

describe("subtractedSpans", () => {
  it("keeps a span that nothing covers", () => {
    expect(subtractedSpans({ start: 0, end: 2 }, [])).toEqual([
      { start: 0, end: 2 },
    ]);
  });

  it("keeps the part after a span covering its start", () => {
    expect(
      subtractedSpans({ start: 0, end: 2 }, [{ start: -1, end: 1 }]),
    ).toEqual([{ start: 1, end: 2 }]);
  });

  it("keeps the parts on either side of a span within it", () => {
    expect(
      subtractedSpans({ start: 0, end: 4 }, [{ start: 1, end: 2 }]),
    ).toEqual([
      { start: 0, end: 1 },
      { start: 2, end: 4 },
    ]);
  });

  it("keeps nothing of a span covered whole", () => {
    expect(
      subtractedSpans({ start: 1, end: 2 }, [{ start: 0, end: 3 }]),
    ).toEqual([]);
  });

  it("takes away spans given out of order", () => {
    expect(
      subtractedSpans({ start: 0, end: 4 }, [
        { start: 3, end: 4 },
        { start: 0, end: 1 },
      ]),
    ).toEqual([{ start: 1, end: 3 }]);
  });
});
