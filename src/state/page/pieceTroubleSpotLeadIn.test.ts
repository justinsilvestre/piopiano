import { note, step } from "#state/fixtures.ts";
import { backStart, leadIn } from "#state/page/pieceTroubleSpotLeadIn.ts";

/** The steps of the given number of measures, four quarter notes each, from measure 1. */
function measures(count: number) {
  return Array.from({ length: count * 4 }, (_, index) =>
    step(index, index * 0.25, [note("RightHand", 72)]),
  );
}

/**
 * The steps of six measures with a repeat of measures 1 to 3 and two endings, measure 4 the first and measure 5 the second,
 * in the order they are played: 1, 2, 3, 4, 1, 2, 3, 5, 6.
 */
function withEndings() {
  const written = measures(6);
  const order = [1, 2, 3, 4, 1, 2, 3, 5, 6].flatMap((number) =>
    written.filter((each) => each.measureNumber === number),
  );
  return order.map((each, index) => ({ ...each, index }));
}

describe("leadIn", () => {
  it("is the measure the run played just before the spot", () => {
    expect(leadIn({ first: 5, last: 6 }, measures(8), measures(8))).toBe(4);
  });

  it("is none when the run began at the spot", () => {
    const steps = measures(8);
    expect(leadIn({ first: 5, last: 6 }, steps.slice(16), steps)).toBe(
      undefined,
    );
  });

  it("is none when the run did not play the measure before the spot", () => {
    const steps = measures(8);
    expect(
      leadIn(
        { first: 5, last: 6 },
        [...steps.slice(0, 12), ...steps.slice(16)],
        steps,
      ),
    ).toBe(undefined);
  });

  it("is none for a second ending, which does not follow the measure printed before it", () => {
    const steps = withEndings();
    expect(leadIn({ first: 5, last: 5 }, steps, steps)).toBe(undefined);
  });
});

describe("backStart", () => {
  it("is the first step of the measure before where the practice began", () => {
    expect(backStart(5, measures(8).slice(8))?.index).toBe(12);
  });

  it("is the first step when the practice began at the first measure", () => {
    expect(backStart(3, measures(8).slice(8))?.index).toBe(8);
  });

  it("is the first step when the practice began before the steps", () => {
    expect(backStart(2, measures(8).slice(8))?.index).toBe(8);
  });

  it("is where the practice began when the measure played before it is not printed before it", () => {
    const steps = withEndings();
    expect(backStart(5, steps)?.measureNumber).toBe(5);
  });
});
