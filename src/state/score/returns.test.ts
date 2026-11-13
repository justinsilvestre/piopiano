import {
  type Bar,
  bar,
  measuresOf,
  stepsOf,
  transposed,
} from "#state/measureFixtures.ts";
import * as Outline from "#state/score/outline.ts";
import type { Return } from "#state/score/returns.ts";
import * as Returns from "#state/score/returns.ts";

describe("Returns.find", () => {
  it("finds a passage that returns as written", () => {
    expect(find([...theme, ...other, ...theme])).toEqual([
      { start: 8, original: 0, length: 4, shift: 0, exact: true },
    ]);
  });

  it("finds a passage that returns in another key", () => {
    expect(
      find([
        ...theme,
        ...other,
        ...theme.map((each) => transposed(7, each)),
      ]).map((found) => found.shift),
    ).toEqual([7]);
  });

  it("finds a passage that returns with a small change", () => {
    expect(
      find([
        ...theme,
        ...other,
        ...theme.slice(0, 3),
        bar([
          [0, [60]],
          [1, [64]],
          [2, [67]],
          [3, [72, 76]],
        ]),
      ]).map((found) => found.exact),
    ).toEqual([false]);
  });

  it("ignores a passage of fewer than four measures that comes back", () => {
    expect(
      find([...theme.slice(0, 3), ...other, ...theme.slice(0, 3)]),
    ).toEqual([]);
  });

  it("ignores measures that follow on from an earlier match", () => {
    expect(
      find([...theme, ...other, ...theme, ...theme]).map(
        (found) => found.start,
      ),
    ).toEqual([8, 12]);
  });
});

function find(bars: readonly Bar[]): Return[] {
  return Returns.find(Outline.build(measuresOf(bars), stepsOf(bars)));
}

const theme: readonly Bar[] = [
  bar([
    [0, [60]],
    [1, [64]],
    [2, [67]],
    [3, [64]],
  ]),
  bar([
    [0, [65]],
    [1, [69]],
    [2, [67]],
    [3, [65]],
  ]),
  bar([
    [0, [64]],
    [1, [67]],
    [2, [59]],
    [3, [62]],
  ]),
  bar([
    [0, [60]],
    [1, [64]],
    [2, [67]],
    [3, [72]],
  ]),
];

const other: readonly Bar[] = [57, 59, 62, 55].map((pitch) =>
  bar([
    [0, [pitch]],
    [2, [pitch + 2]],
  ]),
);
