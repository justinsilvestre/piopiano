import { describe, expect, it } from "vitest";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  chordsOf,
  expectationAt,
  outcomesAt,
} from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { unlessRepeated } from "#state/harmonicAnalysis/engine/expectations/expectationsOfTendencyTones.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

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

describe("tendencyToneExpectations for a seventh whose voice is silent until much later, as in K280/2", () => {
  /** Triads in the left hand under a melody in the right, one chord a measure. */
  const triads: Readonly<Record<string, readonly string[]>> = {
    C: ["C3", "E3", "G3"],
    F: ["F2", "A2", "C3"],
    G: ["G2", "B2", "D3"],
  };
  const measure = (
    at: number,
    right: readonly string[],
    left: readonly string[],
  ): TestEvent => ({
    at,
    notes: [
      ...right.map((name) => ({ name, length: 1 })),
      ...left.map((name) => ({ name, length: 1, hand: "LeftHand" as const })),
    ],
  });
  /**
   * C major in measures 1 and 2 with E in an inner voice, G⁷ in measure 3 with that voice on its seventh F, then a melody alone above
   * C, F, and G major until measure 25, where the inner voice comes back on E.
   */
  const events: readonly TestEvent[] = [
    measure(0, ["C5", "E4"], triads.C ?? []),
    measure(1, ["C5", "E4"], triads.C ?? []),
    measure(2, ["B4", "F4"], ["G2", "D3"]),
    ...Array.from({ length: 21 }, (_, index) =>
      measure(
        3 + index,
        ["C5"],
        triads[["C", "F", "G"][index % 3] ?? "C"] ?? [],
      ),
    ),
    measure(24, ["C5", "E4"], triads.C ?? []),
  ];
  const observations = observe(stepsOf(events));
  const snapshots = analyse(observations);
  const seventh = observations.notes.find(
    (note) => note.eventIndex === 2 && note.midi === 65,
  );
  const outcomes = [...(snapshots.at(-1)?.expectations.values() ?? [])]
    .filter(
      (each) =>
        each.ground.kind === "Tendency" &&
        each.ground.rule.id === "chordal-seventh-falls" &&
        each.about.kind === "Note" &&
        each.about.noteId === seventh?.id,
    )
    .flatMap((each) => each.answers.map((answer) => answer.outcome));

  it("lets the seventh of measure 3 lapse, unanswered by the E of measure 25", () => {
    expect(new Set(outcomes)).toEqual(new Set(["Lapsed"]));
  });
});

describe("tendencyToneExpectations for a seventh in a broken-chord measure, as in Bach's C-major prelude", () => {
  /** A half measure of the prelude's figure: a held bass in the left hand, then a held note and a figure of three notes played twice in sixteenths above it. */
  const halfMeasure = (
    at: number,
    [low, middle, ...figure]: readonly string[],
  ): readonly TestEvent[] => [
    {
      at,
      notes: [{ name: low ?? "C4", length: 0.5, hand: "LeftHand" as const }],
    },
    {
      at: at + 1 / 16,
      notes: [{ name: middle ?? "E4", length: 7 / 16 }],
    },
    ...[...figure, ...figure].map((name, index) => ({
      at: at + (index + 2) / 16,
      notes: [{ name, length: 1 / 16 }],
    })),
  ];
  /** C major in measure 1, D minor seventh over C in measure 2, G⁷ over B in measure 3, and C major again in measure 4. */
  const measures: readonly (readonly string[])[] = [
    ["C4", "E4", "G4", "C5", "E5"],
    ["C4", "D4", "A4", "D5", "F5"],
    ["B3", "D4", "G4", "D5", "F5"],
    ["C4", "E4", "G4", "C5", "E5"],
  ];
  const events = measures.flatMap((notes, index) => [
    ...halfMeasure(index, notes),
    ...halfMeasure(index + 0.5, notes),
  ]);
  const observations = observe(stepsOf(events));
  const snapshots = analyse(observations);
  const seventh = observations.notes.find(
    (note) => note.midi === 60 && note.onset === 1.5,
  );
  const outcomes = [...(snapshots.at(-1)?.expectations.values() ?? [])]
    .filter(
      (each) =>
        each.ground.kind === "Tendency" &&
        each.ground.rule.id === "chordal-seventh-falls" &&
        each.about.kind === "Note" &&
        each.about.noteId === seventh?.id,
    )
    .flatMap((each) => each.answers.map((answer) => answer.outcome));

  it("meets the seventh C of measure 2 with the B on the next downbeat", () => {
    expect(new Set(outcomes)).toEqual(new Set(["Met"]));
  });
});
