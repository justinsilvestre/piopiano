import { range } from "#core/basics.ts";
import {
  type Bar,
  bar,
  chords,
  measuresOf,
  stepsOf,
  transposed,
  withBarline,
  withEnding,
  withFifths,
  withRepeatEnd,
  withRepeatStart,
} from "#state/measureFixtures.ts";
import type { Suggestion } from "#state/score/suggestions.ts";
import * as Suggestions from "#state/score/suggestions.ts";

describe("Suggestions.suggest", () => {
  describe("for a theme, a contrasting part after a double bar, and the theme in another key and then as written", () => {
    it("covers the whole piece in consecutive sections", () => {
      expect(
        suggest(rondo()).map((suggestion) => [
          suggestion.first,
          suggestion.last,
        ]),
      ).toEqual([
        [0, 3],
        [4, 7],
        [8, 11],
        [12, 15],
      ]);
    });

    it("names the sections after their material", () => {
      expect(suggest(rondo()).map(Suggestions.formLabel)).toEqual([
        "A",
        "B",
        "A′",
        "A",
      ]);
    });

    it("gives the double bar as the reason for the second section", () => {
      expect(
        suggest(rondo())
          .slice(1)[0]
          ?.reasons.some((reason) => reason.kind === "AfterDoubleBar"),
      ).toEqual(true);
    });

    it("gives the transposed return as the reason for the third section", () => {
      expect(suggest(rondo()).slice(2)[0]?.reasons).toEqual([
        { kind: "Returns", first: 0, last: 3, shift: 7 },
      ]);
    });
  });

  it("starts a section where the key signature changes", () => {
    expect(
      suggest([
        ...scale(8).slice(0, 4),
        ...scale(8)
          .slice(4)
          .map((each) => withFifths(1, each)),
      ]).map((suggestion) => suggestion.reasons),
    ).toEqual([[], [{ kind: "KeySignatureChanges" }]]);
  });

  it("starts a section after a strong cadence", () => {
    expect(
      suggest([...closingPhrase, ...scale(4)]).map(
        (suggestion) => suggestion.reasons,
      ),
    ).toEqual([
      [],
      [
        {
          kind: "AfterCadence",
          value: { tonic: { letter: "C", alteration: 0 }, mode: "Major" },
        },
      ],
    ]);
  });

  describe("for a repeated passage closed by a first ending and a second ending, followed by a start-repeat sign", () => {
    it("begins no section on either ending", () => {
      expect(
        suggest(repeatWithEndings()).filter(
          (suggestion) => suggestion.first === 4 || suggestion.first === 5,
        ),
      ).toEqual([]);
    });

    it("begins a section at the start-repeat sign", () => {
      expect(suggest(repeatWithEndings()).map((each) => each.first)).toEqual([
        0, 6,
      ]);
    });

    it("gives the endings and the start-repeat sign as the reasons for that section", () => {
      expect(
        suggest(repeatWithEndings())
          .slice(1)
          .map((each) => each.reasons),
      ).toEqual([[{ kind: "AfterEndings" }, { kind: "AtRepeatSign" }]]);
    });
  });

  it("moves a section that would begin on an ending after a cadence to the measure after the ending", () => {
    expect(
      suggest([
        ...closingPhrase,
        ...scale(4)
          .slice(0, 1)
          .map((each) => withEnding(1, each)),
        ...scale(4).slice(1),
      ]).map((each) => each.first),
    ).toEqual([0, 5]);
  });

  it("leaves out a place that would make a section of one measure", () => {
    expect(
      suggest([withBarline("Double", bar([[0, [60]]])), ...scale(5)]),
    ).toEqual([]);
  });

  it("suggests nothing when the score shows nothing to divide it by", () => {
    expect(suggest(scale(8))).toEqual([]);
  });
});

function suggest(bars: readonly Bar[]): Suggestion[] {
  return Suggestions.suggest(measuresOf(bars), stepsOf(bars));
}

function rondo(): Bar[] {
  return [
    ...theme.slice(0, 3),
    ...theme.slice(3).map((each) => withBarline("Double", each)),
    ...contrast,
    ...theme.map((each) => transposed(7, each)),
    ...theme,
  ];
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
  bar([[0, [60, 48]]]),
];

/** Four measures, a first ending closed by an end-repeat sign, a second ending, and four measures from a start-repeat sign. */
function repeatWithEndings(): Bar[] {
  return [
    ...scale(10).slice(0, 4),
    ...scale(10)
      .slice(4, 5)
      .map((each) => withRepeatEnd(withEnding(1, each))),
    ...scale(10)
      .slice(5, 6)
      .map((each) => withEnding(2, each)),
    ...scale(10)
      .slice(6, 7)
      .map((each) => withRepeatStart(each)),
    ...scale(10).slice(7),
  ];
}

/** Four bars in C major closing with the dominant chord and then the tonic chord. */
const closingPhrase: readonly Bar[] = [
  chords([[[0, 4], [64, 67, 72], [48]]]),
  chords([[[0, 4], [65, 69, 72], [53]]]),
  chords([
    [[0, 2], [65, 71, 74], [43]],
    [[2, 2], [62, 67, 71], [43]],
  ]),
  chords([[[0, 4], [64, 67, 72], [48]]]),
];

const contrast: readonly Bar[] = [57, 59, 62, 55].map((pitch) =>
  bar([
    [0, [pitch]],
    [2, [pitch + 2]],
  ]),
);

/** Measures that each rise one step further, so that no measure repeats another. */
function scale(count: number): Bar[] {
  return range(0, count - 1).map((position) =>
    bar([
      [0, [60 + position]],
      [1, [72 + 2 * position]],
    ]),
  );
}
