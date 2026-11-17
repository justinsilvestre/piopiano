import { describe, expect, it } from "vitest";
import { differenceTable } from "./difference-report";

const tally = { time: 4, both: 2, one: 1, neither: 1 };
const differences = {
  hindsight: { key: tally, chord: tally },
  atTheTime: { key: tally, chord: tally },
};

describe("differenceTable", () => {
  it("gives a row to each line asked for", () => {
    expect(
      differenceTable([
        { name: "one", differences },
        { name: "two", differences },
      ]).split("\n"),
    ).toHaveLength(4);
  });

  it("writes the time of difference and the shares offered both, one, and neither", () => {
    expect(differenceTable([{ name: "one", differences }])).toContain(
      "| 4.0 | 50.0% / 25.0% / 25.0% |",
    );
  });
});
