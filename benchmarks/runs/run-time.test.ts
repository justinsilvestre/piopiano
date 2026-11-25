import { describe, expect, it } from "vitest";
import { runTimeOf, runTimeWords } from "./run-time";

const seconds = [
  { piece: "K283/1", seconds: 40 },
  { piece: "K545/1", seconds: 10 },
  { piece: "K330/2", seconds: 25.04 },
  { piece: "K311/3", seconds: 30 },
];

describe("runTimeOf", () => {
  it("adds up the seconds every piece took on its thread", () => {
    expect(
      runTimeOf(seconds, { threads: 4, wallSeconds: 50, isRescored: false })
        .threadSeconds,
    ).toBe(105);
  });

  it("names the three slowest pieces, the slowest first", () => {
    expect(
      runTimeOf(seconds, { threads: 4, wallSeconds: 50, isRescored: false })
        .slowest,
    ).toEqual([
      { piece: "K283/1", seconds: 40 },
      { piece: "K311/3", seconds: 30 },
      { piece: "K330/2", seconds: 25 },
    ]);
  });
});

describe("runTimeWords", () => {
  const before = runTimeOf(seconds, {
    threads: 4,
    wallSeconds: 50,
    isRescored: false,
  });
  const after = runTimeOf(
    seconds.map((each) => ({ ...each, seconds: each.seconds * 2 })),
    { threads: 8, wallSeconds: 60, isRescored: false },
  );

  it("gives the thread-seconds before and after, with the change", () => {
    expect(runTimeWords(before, after)).toContain(
      "105 thread-seconds → 210 (+100%)",
    );
  });

  it("names the slowest pieces after", () => {
    expect(runTimeWords(before, after)).toContain("K283/1 80 s");
  });

  it("says when a run holds no run time", () => {
    expect(runTimeWords(undefined, after)).toContain(
      "the run before holds no run time",
    );
  });

  it("says when one run rescored saved output", () => {
    expect(runTimeWords(before, { ...after, isRescored: true })).toContain(
      "rescored",
    );
  });
});
