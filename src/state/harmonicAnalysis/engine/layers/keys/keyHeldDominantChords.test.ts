import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  heldDominantChordOf,
  isTonicizedTriad,
  type PathChord,
} from "#state/harmonicAnalysis/engine/layers/keys/keyHeldDominantChords.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";

const G = { letter: "G", alter: 0 } as const;
const C = { letter: "C", alter: 0 } as const;

function pathChord(
  start: number,
  end: number,
  {
    root = G,
    quality = "DominantSeventh",
    isOverRoot = true,
    bassPitchClass,
  }: Partial<{
    root: PathChord["chord"]["root"];
    quality: Quality;
    isOverRoot: boolean;
    bassPitchClass: number;
  }> = {},
): PathChord {
  return {
    id: `chord:${start}`,
    label: "G7",
    chord: { root, quality },
    isOverRoot,
    bassPitchClass,
    start,
    end,
  };
}

/** Two segments of half a whole note each. */
const before = { start: 0, end: 0.5 };
const span = { start: 0.5, end: 1 };

describe("heldDominantChordOf", () => {
  it("gives the dominant seventh chord the path holds over its root through both segments", () => {
    expect(heldDominantChordOf([pathChord(0, 1)], span, before)?.id).toBe(
      "chord:0",
    );
  });

  it("gives a major triad held over its root through both segments", () => {
    expect(
      heldDominantChordOf([pathChord(0, 1, { quality: "Major" })], span, before)
        ?.id,
    ).toBe("chord:0");
  });

  it("counts a triad and a seventh chord on the same root as one dominant", () => {
    expect(
      heldDominantChordOf(
        [pathChord(0, 0.5, { quality: "Major" }), pathChord(0.5, 1)],
        span,
        before,
      )?.id,
    ).toBe("chord:0.5");
  });

  it("allows another chord in the weaker part of the segment", () => {
    expect(
      heldDominantChordOf(
        [
          pathChord(0, 0.875),
          pathChord(0.875, 1, { root: C, quality: "Major" }),
        ],
        span,
        before,
      )?.id,
    ).toBe("chord:0");
  });

  it("gives nothing where the dominant lasts half the segment or less", () => {
    expect(
      heldDominantChordOf(
        [pathChord(0, 0.75), pathChord(0.75, 1, { root: C, quality: "Major" })],
        span,
        before,
      ),
    ).toBeUndefined();
  });

  it("gives nothing where another chord sounds at the segment's start", () => {
    expect(
      heldDominantChordOf(
        [
          pathChord(0, 0.5),
          pathChord(0.5, 0.625, { root: C, quality: "Major" }),
          pathChord(0.625, 1),
        ],
        span,
        before,
      ),
    ).toBeUndefined();
  });

  it("gives nothing where the segment before holds another chord", () => {
    expect(
      heldDominantChordOf(
        [pathChord(0, 0.5, { root: C, quality: "Major" }), pathChord(0.5, 1)],
        span,
        before,
      ),
    ).toBeUndefined();
  });

  it("gives nothing where the dominant is not over its root", () => {
    expect(
      heldDominantChordOf(
        [pathChord(0, 1, { isOverRoot: false })],
        span,
        before,
      ),
    ).toBeUndefined();
  });

  it("gives nothing for a minor triad", () => {
    expect(
      heldDominantChordOf(
        [pathChord(0, 1, { quality: "Minor" })],
        span,
        before,
      ),
    ).toBeUndefined();
  });

  it("gives nothing where the path holds no chord", () => {
    expect(heldDominantChordOf([], span, before)).toBeUndefined();
  });

  describe("when a six-four chord over the dominant's root elaborates it", () => {
    const sixFour = (start: number, end: number) =>
      pathChord(start, end, {
        root: C,
        quality: "Major",
        isOverRoot: false,
        bassPitchClass: 7,
      });

    it("counts the six-four as the dominant held", () => {
      expect(
        heldDominantChordOf(
          [
            pathChord(0, 0.25, { quality: "Major" }),
            sixFour(0.25, 0.5),
            pathChord(0.5, 0.75, { quality: "Major" }),
            sixFour(0.75, 1),
          ],
          span,
          before,
        )?.id,
      ).toBe("chord:0.5");
    });

    it("gives the dominant before a six-four that opens the segment", () => {
      expect(
        heldDominantChordOf(
          [pathChord(0, 0.5, { quality: "Major" }), sixFour(0.5, 1)],
          span,
          before,
        )?.id,
      ).toBe("chord:0");
    });

    it("gives nothing for a six-four with no dominant before it", () => {
      expect(
        heldDominantChordOf([sixFour(0, 1)], span, before),
      ).toBeUndefined();
    });
  });
});

describe("isTonicizedTriad", () => {
  const tonic = pathChord(0.5, 1, { root: C, quality: "Major" });

  it("holds for a major triad reached from its dominant over the dominant's root", () => {
    expect(isTonicizedTriad([pathChord(0, 0.5), tonic], tonic)).toBe(true);
  });

  it("holds for a major triad reached from the dominant triad", () => {
    expect(
      isTonicizedTriad([pathChord(0, 0.5, { quality: "Major" }), tonic], tonic),
    ).toBe(true);
  });

  it("looks past a chord over the triad's root once the triad has arrived", () => {
    expect(
      isTonicizedTriad(
        [
          pathChord(0, 0.25),
          pathChord(0.25, 0.375, { root: C, quality: "Major" }),
          pathChord(0.375, 0.5, {
            root: { letter: "F", alter: 0 },
            quality: "Major",
            isOverRoot: false,
            bassPitchClass: 0,
          }),
          tonic,
        ],
        tonic,
      ),
    ).toBe(true);
  });

  it("does not look past a chord over the triad's root before the triad arrives", () => {
    expect(
      isTonicizedTriad(
        [
          pathChord(0, 0.25),
          pathChord(0.25, 0.5, {
            root: { letter: "F", alter: 0 },
            quality: "Major",
            isOverRoot: false,
            bassPitchClass: 0,
          }),
          tonic,
        ],
        tonic,
      ),
    ).toBe(false);
  });

  it("looks past a chord on the held triad's own root", () => {
    expect(
      isTonicizedTriad(
        [
          pathChord(0, 0.25),
          pathChord(0.25, 0.5, {
            root: C,
            quality: "Major",
            isOverRoot: false,
          }),
          tonic,
        ],
        tonic,
      ),
    ).toBe(true);
  });

  it("does not hold where the dominant before is not over its root", () => {
    expect(
      isTonicizedTriad(
        [pathChord(0, 0.5, { isOverRoot: false }), tonic],
        tonic,
      ),
    ).toBe(false);
  });

  it("does not hold where the chord before is on another root", () => {
    expect(
      isTonicizedTriad(
        [pathChord(0, 0.5, { root: { letter: "D", alter: 0 } }), tonic],
        tonic,
      ),
    ).toBe(false);
  });

  it("does not hold for a seventh chord", () => {
    const seventh = pathChord(0.5, 1, { root: C });
    expect(isTonicizedTriad([pathChord(0, 0.5), seventh], seventh)).toBe(false);
  });

  it("does not hold where the path shows no chord before", () => {
    expect(isTonicizedTriad([tonic], tonic)).toBe(false);
  });
});

/** A cadence in C major in half notes, then its dominant seventh held over G for some measures, the melody circling G with its upper and lower neighbours. */
function heldDominantAfterCadence(measures: number): readonly TestEvent[] {
  const held = Array.from({ length: measures }, (_, measure) => [
    {
      at: 2 + measure,
      notes: [
        { name: "G2", length: 1, hand: "LeftHand" as const },
        { name: "B3", length: 1, hand: "LeftHand" as const },
        { name: "D4", length: 1 },
        { name: "F4", length: 1 },
        { name: "G4", length: 0.25 },
      ],
    },
    ...["A4", "G4", "F#4"].map((name, beat) => ({
      at: 2 + measure + (beat + 1) / 4,
      notes: [{ name, length: 0.25 }],
    })),
  ]);
  return [
    ...chords(
      ["C3", "E4", "G4", "C5"],
      ["F3", "F4", "A4", "C5"],
      ["G2", "D4", "G4", "B4"],
      ["C3", "E4", "G4", "C5"],
    ),
    ...held.flat(),
  ];
}

/** The tonic triad of C major held over C from the first downbeat for some measures, the melody circling E with its upper and lower neighbours. */
function heldOpeningTonic(measures: number): readonly TestEvent[] {
  return Array.from({ length: measures }, (_, measure) => [
    {
      at: measure,
      notes: [
        { name: "C3", length: 1, hand: "LeftHand" as const },
        { name: "G3", length: 1, hand: "LeftHand" as const },
        { name: "C4", length: 1 },
        { name: "E4", length: 0.25 },
      ],
    },
    ...["F4", "E4", "D4"].map((name, beat) => ({
      at: measure + (beat + 1) / 4,
      notes: [{ name, length: 0.25 }],
    })),
  ]).flat();
}

/**
 * An authentic cadence in C major in half notes, the dominant triad and then its seventh, and the tonic triad held over C after it for some measures,
 * the melody in each measure an F on the downbeat that steps up to G and comes down through F to E.
 */
function heldTonicAfterCadence(measures: number): readonly TestEvent[] {
  const held = Array.from({ length: measures }, (_, measure) =>
    ["F4", "G4", "F4", "E4"].map((name, beat) => ({
      at: 2 + measure + beat / 4,
      notes: [
        { name, length: 0.25 },
        ...(beat === 0
          ? [
              { name: "C3", length: 1, hand: "LeftHand" as const },
              { name: "G3", length: 1, hand: "LeftHand" as const },
              { name: "C4", length: 1 },
            ]
          : []),
      ],
    })),
  );
  return [
    ...chords(
      ["C3", "E4", "G4", "C5"],
      ["F3", "F4", "A4", "C5"],
      ["G2", "D4", "G4", "B4"],
      ["G2", "D4", "F4", "B4"],
    ),
    ...held.flat(),
  ];
}

describe("analyse", () => {
  describe("when the piece opens on its tonic triad held over its root", () => {
    it("reads it as the dominant of no key", () => {
      const last = snapshotsOf(heldOpeningTonic(4)).at(-1);
      expect(
        [...(last?.hypotheses.values() ?? [])].flatMap((each) =>
          each.kind === "Key"
            ? each.reasons.filter((reason) =>
                reason.condition.includes("as the dominant of"),
              )
            : [],
        ),
      ).toEqual([]);
    });
  });

  describe("when the tonic triad is held over its root after the dominant it is reached from", () => {
    it("reads it as the dominant of no key", () => {
      const last = snapshotsOf(heldTonicAfterCadence(4)).at(-1);
      expect(
        [...(last?.hypotheses.values() ?? [])].flatMap((each) =>
          each.kind === "Key"
            ? each.reasons.filter((reason) =>
                reason.condition.includes("as the dominant of"),
              )
            : [],
        ),
      ).toEqual([]);
    });
  });

  describe("when the dominant seventh is held over its root with neighbour notes after a cadence", () => {
    const last = snapshotsOf(heldDominantAfterCadence(6)).at(-1);

    it("keeps the key it is the dominant of", () => {
      expect(last?.rankings.Key?.best.at(-1)?.id).toBe("key:0:C");
    });

    it("gives the key a reason through the chord", () => {
      const key = last?.hypotheses.get("key:0:C");
      expect(
        key?.reasons.some(
          (each) => last?.hypotheses.get(each.via ?? "")?.kind === "Chord",
        ),
      ).toBe(true);
    });
  });
});
