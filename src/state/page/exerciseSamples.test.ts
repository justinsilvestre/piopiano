import * as ExerciseSamples from "#state/page/exerciseSamples.ts";

describe("ExerciseSamples.spreadPick", () => {
  it("takes every item when there are no more than asked for", () => {
    expect(ExerciseSamples.spreadPick(0, 3, ["a", "b"])).toEqual(["a", "b"]);
  });

  it("spreads the picks evenly over the list", () => {
    expect(
      ExerciseSamples.spreadPick(
        0,
        3,
        Array.from({ length: 9 }, (_, index) => index),
      ),
    ).toEqual([0, 3, 6]);
  });

  it("gives other picks for another shuffle", () => {
    const items = Array.from({ length: 100 }, (_, index) => index);
    expect(ExerciseSamples.spreadPick(1, 3, items)).not.toEqual(
      ExerciseSamples.spreadPick(0, 3, items),
    );
  });

  it("never picks the same item twice", () => {
    expect(
      new Set(ExerciseSamples.spreadPick(5, 3, [0, 1, 2, 3])).size,
    ).toEqual(3);
  });
});
