import { describe, expect, it } from "vitest";
import { stackColumns } from "#web/score-ghost-stack.ts";

const halfSpace = 5;
/** The top of the step's only head. */
const headTop = 50;

/** A ghost a number of letter names above the step's head, without an accidental. */
function ghost(letterSteps: number) {
  return {
    box: {
      left: 100,
      top: headTop - letterSteps * halfSpace,
      width: 12,
      height: 10,
    },
    accidentalWidth: 0,
  };
}

describe("stackColumns", () => {
  it("keeps a ghost a third from the step's head in line with it", () => {
    expect(stackColumns([ghost(2)], [headTop], true, halfSpace)).toEqual([0]);
  });

  it("sets a ghost a third from the step's head beside it when ghosts may not stay in line", () => {
    expect(stackColumns([ghost(2)], [headTop], false, halfSpace)).toEqual([1]);
  });

  it("sets a ghost a second from the step's head in the first column beside it", () => {
    expect(stackColumns([ghost(1)], [headTop], true, halfSpace)).toEqual([1]);
  });

  it("sets ghosts a second apart in neighboring columns", () => {
    expect(
      stackColumns([ghost(0), ghost(1)], [headTop], true, halfSpace),
    ).toEqual([1, 2]);
  });

  it("sets three ghosts a second or less apart in three columns", () => {
    expect(
      stackColumns([ghost(0), ghost(1), ghost(1)], [headTop], true, halfSpace),
    ).toEqual([1, 2, 3]);
  });
});
