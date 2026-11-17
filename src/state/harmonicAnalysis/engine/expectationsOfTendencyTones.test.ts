import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  chordsOf,
  expectationAt,
  outcomesAt,
} from "#state/harmonicAnalysis/engine/expectationsForTest.ts";
import { unlessRepeated } from "#state/harmonicAnalysis/engine/expectationsOfTendencyTones.ts";

/** C major, G major with its leading tone on top, and C major again. The B is note 3. */
const onTop = snapshotsOf(
  chordsOf([
    ["C5", "E4", "C3"],
    ["B4", "D4", "G2"],
    ["C5", "E4", "C3"],
  ]),
);
/** The same progression with the leading tone in the middle voice. The B is note 4. */
const inTheMiddle = snapshotsOf(
  chordsOf([
    ["E5", "C4", "C3"],
    ["D5", "B3", "G2"],
    ["E5", "C4", "C3"],
  ]),
);
/** C major, G major, and F major, with the melody falling by step from C through B to A. The B is note 3. */
const fallingLine = snapshotsOf(
  chordsOf([
    ["C5", "E4", "C3"],
    ["B4", "D4", "G2"],
    ["A4", "F4", "F2"],
  ]),
);
/** C major, G⁷, and C major, with the seventh falling from F to E. The F is note 4. */
const seventhFalling = snapshotsOf(
  chordsOf([
    ["C5", "E4", "C3"],
    ["B4", "F4", "G2"],
    ["C5", "E4", "C3"],
  ]),
);

/** C major, G major, and C major, with the leading tone in the middle voice leaping down to the fifth of the tonic chord. The B is note 4. */
const leapingInTheMiddle = snapshotsOf(
  chordsOf([
    ["E5", "C4", "C3"],
    ["D5", "B3", "G2"],
    ["E5", "G3", "C3"],
    ["F5", "A3", "F2"],
  ]),
);
/**
 * C major, G⁷ over D with its seventh on top, and C major over E, with the seventh rising from F to G. The F is note 3.
 * The G⁷ chord that ends where C major begins is `chord:1-2:G7`.
 */
const seventhRisingFromFourThree = snapshotsOf(
  chordsOf([
    ["E5", "G4", "C3"],
    ["F5", "B4", "G4", "D3"],
    ["G5", "C5", "G4", "E3"],
  ]),
);

describe("tendencyToneExpectations", () => {
  describe("for a leading tone in a key", () => {
    it("expects the tonic a half step above", () => {
      expect(
        expectationAt(onTop, 1, "leading-tone-rises:key:0:C:3")?.projected,
      ).toEqual([
        { kind: "Note", midi: 72, spelling: { letter: "C", alter: 0 } },
      ]);
    });

    it("is met when the tonic follows", () => {
      expect(outcomesAt(onTop, 2, "leading-tone-rises:key:0:C:3")).toEqual([
        "Met",
      ]);
    });

    it("is raised of a leading tone in a middle voice too", () => {
      expect(
        outcomesAt(inTheMiddle, 2, "leading-tone-rises:key:0:C:4"),
      ).toEqual(["Met"]);
    });

    it("is released where a leading tone in a middle voice goes another way", () => {
      expect(
        outcomesAt(leapingInTheMiddle, 3, "leading-tone-rises:key:0:C:4"),
      ).toEqual(["Released"]);
    });

    it("is released by a line falling by step from the tonic", () => {
      expect(
        outcomesAt(fallingLine, 2, "leading-tone-rises:key:0:C:3"),
      ).toEqual(["Released"]);
    });
  });

  describe("for the leading tone of a dominant chord", () => {
    it("is raised by the chord's Roman numeral where the note is in the top voice", () => {
      expect(
        outcomesAt(onTop, 2, "outer-leading-tone-rises:numeral:chord:1:G:C:3"),
      ).toEqual(["Met"]);
    });

    it("is not raised where the note is in a middle voice", () => {
      expect(
        expectationAt(
          inTheMiddle,
          2,
          "outer-leading-tone-rises:numeral:chord:1:G:C:4",
        ),
      ).toBeUndefined();
    });
  });

  describe("for the seventh of a seventh chord", () => {
    it("is named for the step down it expects", () => {
      expect(
        expectationAt(seventhFalling, 1, "chordal-seventh-falls:chord:1:G7:4")
          ?.label,
      ).toBe("F down by step");
    });

    it("is met when the note falls by step", () => {
      expect(
        outcomesAt(seventhFalling, 2, "chordal-seventh-falls:chord:1:G7:4"),
      ).toEqual(["Met"]);
    });

    it("is released when the seventh of a dominant seventh chord over its fifth rises by step", () => {
      expect(
        outcomesAt(
          seventhRisingFromFourThree,
          2,
          "chordal-seventh-falls:chord:1-2:G7:3",
        ),
      ).toEqual(["Released"]);
    });
  });
});

describe("unlessRepeated", () => {
  const note = { midi: 65 } as Parameters<typeof unlessRepeated>[0];
  const verdictOn = unlessRepeated(note, (next) => next < 65);

  it("releases the expectation when the same note is struck again", () => {
    expect(verdictOn(65)).toBeUndefined();
  });

  it("gives the verdict on any other note", () => {
    expect(verdictOn(64)).toBe(true);
  });
});
