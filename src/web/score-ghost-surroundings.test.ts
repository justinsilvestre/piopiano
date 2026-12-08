import { describe, expect, it } from "vitest";
import { columnOf } from "#web/score-ghost-surroundings.ts";

const head = { left: 100, top: 50, width: 12, height: 10 };
const measure = { left: 40, right: 300 };
const line = { top: 0, bottom: 200 };

/** A head of another step at the given place on the line. */
function neighbor(left: number, top = 50) {
  return { left, top, width: 12, height: 10 };
}

describe("columnOf", () => {
  it("reaches from the step before to the step after", () => {
    expect(
      columnOf([head], [neighbor(70), neighbor(140)], measure, line),
    ).toEqual({
      left: 82,
      right: 140,
    });
  });

  it("reaches to the measure's edges where no step is beside it", () => {
    expect(columnOf([head], [], measure, line)).toEqual(measure);
  });

  it("leaves out steps on other lines of music", () => {
    expect(columnOf([head], [neighbor(70, 400)], measure, line)).toEqual(
      measure,
    );
  });
});
