import { describe, expect, it } from "vitest";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const chordAt = (...args: Parameters<typeof hypothesisAt>) => {
  const hypothesis = hypothesisAt(...args);
  return hypothesis?.kind === "Chord" ? hypothesis : undefined;
};

/** Sixteenth notes in turn, nothing held, each in the right hand unless its name ends in "L". */
const brokenChord = (...names: readonly string[]): readonly TestEvent[] =>
  names.map((name, index) => ({
    at: index / 16,
    notes: [
      name.endsWith("L")
        ? { name: name.slice(0, -1), length: 1 / 16, hand: "LeftHand" }
        : { name, length: 1 / 16 },
    ],
  }));

/** C, E, and G struck over the given bass. */
const triadOver = (bass: string): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      { name: "C5", length: 1 },
      { name: "E5", length: 1 },
      { name: "G5", length: 1 },
      { name: bass, length: 1, hand: "LeftHand" },
    ],
  },
];

/** Two notes struck together, the first in the bass. */
const dyad = (bass: string, upper: string): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      { name: bass, length: 1, hand: "LeftHand" },
      { name: upper, length: 1 },
    ],
  },
];

describe("openedChords", () => {
  it("opens a chord over a bass that is one of its members", () => {
    expect(
      hypothesisAt(snapshotsOf(triadOver("E3")), 0, "chord:0:C"),
    ).toBeDefined();
  });

  it("opens no chord over a bass outside it", () => {
    expect(
      hypothesisAt(snapshotsOf(triadOver("F#3")), 0, "chord:0:C"),
    ).toBeUndefined();
  });

  describe("from two notes", () => {
    it("opens a triad whose root they include", () => {
      expect(
        hypothesisAt(snapshotsOf(dyad("C3", "E5")), 0, "chord:0:C"),
      ).toBeDefined();
    });

    it("opens no triad whose root they leave out", () => {
      expect(
        hypothesisAt(snapshotsOf(dyad("C3", "E5")), 0, "chord:0:Am"),
      ).toBeUndefined();
    });
  });

  describe("from a root and third a minor third apart, after a C-major chord", () => {
    const afterCMajor: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "C3", length: 1 / 2, hand: "LeftHand" },
          { name: "E5", length: 1 / 2 },
          { name: "G5", length: 1 / 2 },
        ],
      },
      {
        at: 1 / 2,
        notes: [
          { name: "B2", length: 1 / 2, hand: "LeftHand" },
          { name: "D5", length: 1 / 2 },
        ],
      },
    ];
    const snapshots = snapshotsOf(afterCMajor);

    it("opens the diminished triad whose fifth the key holds", () => {
      expect(hypothesisAt(snapshots, 1, "chord:1:B°")).toBeDefined();
    });

    it("opens no minor triad whose fifth the key leaves out, since the diminished triad accounts for the notes as well", () => {
      expect(hypothesisAt(snapshots, 1, "chord:1:Bm")).toBeUndefined();
    });
  });

  describe("from a root and seventh a minor seventh apart, after a C-major chord", () => {
    const afterCMajor = (bass: string, upper: string): readonly TestEvent[] => [
      {
        at: 0,
        notes: [
          { name: "C3", length: 1 / 2, hand: "LeftHand" },
          { name: "E5", length: 1 / 2 },
          { name: "G5", length: 1 / 2 },
        ],
      },
      {
        at: 1 / 2,
        notes: [
          { name: bass, length: 1 / 2, hand: "LeftHand" },
          { name: upper, length: 1 / 2 },
        ],
      },
    ];

    it("opens the dominant seventh chord of the key", () => {
      expect(
        hypothesisAt(snapshotsOf(afterCMajor("G2", "F5")), 1, "chord:1:G7"),
      ).toBeDefined();
    });

    it("opens no dominant seventh chord of a triad in the key, whose altered third is not heard", () => {
      expect(
        hypothesisAt(snapshotsOf(afterCMajor("A2", "G5")), 1, "chord:1:A7"),
      ).toBeUndefined();
    });
  });

  it("opens no augmented triad from a major triad's root and third, which the major triad accounts for as well", () => {
    expect(
      hypothesisAt(snapshotsOf(dyad("C3", "E5")), 0, "chord:0:C+"),
    ).toBeUndefined();
  });

  describe("from the notes of a beat heard one at a time, while the chord of the beat before is open", () => {
    it("opens the chord they spell from where the beat begins", () => {
      expect(
        hypothesisAt(
          snapshotsOf(brokenChord("F3L", "A4", "C5", "A4", "G3L", "D5", "B4")),
          6,
          "chord:4:G",
        ),
      ).toBeDefined();
    });

    it("begins it at its lowest note when that note comes later in the beat", () => {
      expect(
        chordAt(
          snapshotsOf(brokenChord("F3L", "A4", "C5", "A4", "G4", "C5", "E3L")),
          6,
          "chord:6:C",
        )?.basses[0]?.member,
      ).toBe(1);
    });

    it("also begins it where the beat begins when the notes before its lowest note are its own", () => {
      expect(
        hypothesisAt(
          snapshotsOf(brokenChord("F3L", "A4", "C5", "A4", "G4", "C5", "E3L")),
          6,
          "chord:4:C",
        ),
      ).toBeDefined();
    });

    it("opens the chord whose root comes later in the beat as its lowest note from where the beat begins", () => {
      expect(
        hypothesisAt(
          snapshotsOf(brokenChord("F3L", "A4", "C5", "A4", "Bb4", "D5", "G3L")),
          6,
          "chord:4:Gm",
        ),
      ).toBeDefined();
    });
  });

  it("opens no chord from a line moving by step over a held bass", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "G3", length: 0.5, hand: "LeftHand" },
          { name: "C5", length: 1 / 16 },
        ],
      },
      { at: 1 / 16, notes: [{ name: "B4", length: 1 / 16 }] },
      { at: 2 / 16, notes: [{ name: "A4", length: 1 / 16 }] },
    ];
    expect(hypothesisAt(snapshotsOf(events), 2, "chord:0:Am7")).toBeUndefined();
  });

  it("opens no chord from notes of the beat where one sounding with them is spelled for another chord", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "D4", length: 0.25, hand: "LeftHand" },
          { name: "Cb5", length: 0.25 },
        ],
      },
      { at: 1 / 16, notes: [{ name: "F4", length: 1 / 16 }] },
      { at: 2 / 16, notes: [{ name: "Ab4", length: 1 / 16 }] },
    ];
    expect(hypothesisAt(snapshotsOf(events), 2, "chord:0:B°7")).toBeUndefined();
  });

  it("opens no chord over a note held into the beat outside it", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "C3", length: 0.25, hand: "LeftHand" },
          { name: "E5", length: 0.5 },
        ],
      },
      { at: 0.25, notes: [{ name: "G3", length: 1 / 16, hand: "LeftHand" }] },
      { at: 5 / 16, notes: [{ name: "B3", length: 1 / 16, hand: "LeftHand" }] },
      { at: 6 / 16, notes: [{ name: "D4", length: 1 / 16, hand: "LeftHand" }] },
    ];
    expect(hypothesisAt(snapshotsOf(events), 3, "chord:1:G")).toBeUndefined();
  });

  it("opens no chord from a beat of one pitch class that the chord sounding has as a member", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "E4", length: 1 / 4 },
          { name: "G4", length: 1 / 4 },
          { name: "C3", length: 1 / 4, hand: "LeftHand" },
        ],
      },
      {
        at: 1 / 4,
        notes: [
          { name: "E5", length: 1 / 4 },
          { name: "E4", length: 1 / 4, hand: "LeftHand" },
        ],
      },
    ];
    expect(hypothesisAt(snapshotsOf(events), 1, "chord:1:Em")).toBeUndefined();
  });

  describe("from a beat of one pitch class after a note outside the chord before has ended it", () => {
    /** A C major triad for a beat, a F♯5 alone on the second beat, and the given note alone on the third. */
    const thenAlone = (name: string): readonly TestEvent[] => [
      {
        at: 0,
        notes: [
          { name: "C4", length: 1 / 4 },
          { name: "E4", length: 1 / 4 },
          { name: "G4", length: 1 / 4 },
          { name: "C3", length: 1 / 4, hand: "LeftHand" },
        ],
      },
      { at: 1 / 4, notes: [{ name: "F#5", length: 1 / 4 }] },
      { at: 1 / 2, notes: [{ name, length: 1 / 4 }] },
    ];

    it("hears the chord before again where the pitch class is its member", () => {
      expect(
        chordAt(snapshotsOf(thenAlone("E5")), 2, "chord:2:C"),
      ).toBeDefined();
    });

    it("hears no chord where the pitch class is not its member", () => {
      expect(
        chordAt(snapshotsOf(thenAlone("F5")), 2, "chord:2:C"),
      ).toBeUndefined();
    });
  });

  describe("from a beat of one pitch class alone, which the chord before lacks, once the beat has passed", () => {
    /** A C major triad for a beat, a G dominant seventh for a beat, and the given note alone from the time given. */
    const afterCAndG7 = (name: string, at = 1 / 2): readonly TestEvent[] => [
      {
        at: 0,
        notes: [
          { name: "C3", length: 1 / 4, hand: "LeftHand" },
          { name: "C4", length: 1 / 4 },
          { name: "E4", length: 1 / 4 },
          { name: "G4", length: 1 / 4 },
        ],
      },
      {
        at: 1 / 4,
        notes: [
          { name: "G2", length: 1 / 4, hand: "LeftHand" },
          { name: "B3", length: 1 / 4 },
          { name: "D4", length: 1 / 4 },
          { name: "F4", length: 1 / 4 },
        ],
      },
      { at, notes: [{ name, length: 1 / 4 }] },
    ];

    it("opens the primary triad of the key that holds it", () => {
      expect(
        chordAt(snapshotsOf(afterCAndG7("E5")), 3, "chord:2:C"),
      ).toBeDefined();
    });

    it("opens nothing while the beat is under way", () => {
      expect(
        chordAt(snapshotsOf(afterCAndG7("E5")), 2, "chord:2:C"),
      ).toBeUndefined();
    });

    it("opens no other triad that holds it", () => {
      expect(
        chordAt(snapshotsOf(afterCAndG7("E5")), 3, "chord:2:Am"),
      ).toBeUndefined();
    });

    it("opens each primary triad that holds it", () => {
      const snapshots = snapshotsOf(afterCAndG7("C5"));
      expect(
        ["chord:2:C", "chord:2:F"].every(
          (id) => chordAt(snapshots, 3, id) !== undefined,
        ),
      ).toBe(true);
    });

    it("opens nothing on a beat weaker than the one the chord before began on", () => {
      const events = afterCAndG7("E5", 3 / 4).map((each, index) =>
        index === 1 ? { ...each, at: 1 / 2 } : each,
      );
      expect(chordAt(snapshotsOf(events), 3, "chord:2:C")).toBeUndefined();
    });

    it("opens nothing from a note alone off the beat", () => {
      expect(
        chordAt(snapshotsOf(afterCAndG7("E5", 9 / 16)), 3, "chord:2:C"),
      ).toBeUndefined();
    });
  });

  describe("from its notes struck again on the next beat while it is still open", () => {
    /** The given first beat, then C3, E♭4 and G4 struck on the second beat. */
    const thenCMinor = (
      ...firstBeat: readonly TestEvent[]
    ): readonly TestEvent[] => [
      ...firstBeat,
      {
        at: 1 / 4,
        notes: [
          { name: "C3", length: 1 / 4, hand: "LeftHand" },
          { name: "Eb4", length: 1 / 4 },
          { name: "G4", length: 1 / 4 },
        ],
      },
    ];
    const upper = (...names: readonly string[]): TestEvent => ({
      at: 0,
      notes: names.map((name) => ({ name, length: 1 / 4 })),
    });
    const bass = (name: string, at: number): TestEvent => ({
      at,
      notes: [{ name, length: 1 / 4 - at, hand: "LeftHand" }],
    });

    it("opens it again where a rival on another root began with it", () => {
      const eFlatThenC = thenCMinor(upper("Eb4", "G4"), bass("C3", 1 / 8));
      expect(
        hypothesisAt(snapshotsOf(eFlatThenC), 2, "chord:2:Cm"),
      ).toBeDefined();
    });

    it("opens it no more where only a rival on the same root began with it", () => {
      const openFifth = thenCMinor(upper("C4", "G4"), bass("C3", 0));
      expect(
        hypothesisAt(snapshotsOf(openFifth), 1, "chord:1:Cm"),
      ).toBeUndefined();
    });

    it("opens it no more where no rival began with it or since", () => {
      const cMinor = thenCMinor(upper("Eb4", "G4"), bass("C3", 0));
      expect(
        hypothesisAt(snapshotsOf(cMinor), 1, "chord:1:Cm"),
      ).toBeUndefined();
    });
  });

  it("opens a chord struck with an accented note outside it before that note resolves", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "F3", length: 1 / 4, hand: "LeftHand" },
          { name: "A4", length: 1 / 4 },
          { name: "C5", length: 1 / 4 },
        ],
      },
      {
        at: 1 / 4,
        notes: [
          { name: "C3", length: 1 / 4, hand: "LeftHand" },
          { name: "E4", length: 1 / 4 },
          { name: "G4", length: 1 / 4 },
          { name: "D5", length: 1 / 8 },
        ],
      },
      { at: 3 / 8, notes: [{ name: "C5", length: 1 / 8 }] },
    ];
    expect(hypothesisAt(snapshotsOf(events), 1, "chord:1:C")).toBeDefined();
  });

  it("opens a chord heard without its third over a pedal point outside it with no doubts about its third", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "Bb2", length: 1 / 2, hand: "LeftHand" },
          { name: "D4", length: 1 / 8 },
          { name: "F4", length: 1 / 8 },
        ],
      },
      {
        at: 1 / 8,
        notes: [
          { name: "A4", length: 1 / 8 },
          { name: "Eb5", length: 1 / 8 },
          { name: "Gb5", length: 1 / 8 },
        ],
      },
    ];
    expect(chordAt(snapshotsOf(events), 1, "chord:1:A°7")?.doubts).toEqual([]);
  });

  describe("from a major triad's seventh struck without its root", () => {
    /** A D major triad over a D3 struck for a beat, then the given left-hand notes on the second beat. */
    const thenOnBeatTwo = (
      ...left: readonly string[]
    ): readonly TestEvent[] => [
      {
        at: 0,
        notes: [
          { name: "D3", length: 0.25, hand: "LeftHand" },
          { name: "F#4", length: 0.5 },
          { name: "A4", length: 0.5 },
        ],
      },
      {
        at: 0.25,
        notes: left.map((name) => ({
          name,
          length: 0.25,
          hand: "LeftHand" as const,
        })),
      },
    ];

    it("opens the dominant seventh chord from where the triad began, while its root is the bass", () => {
      expect(
        hypothesisAt(snapshotsOf(thenOnBeatTwo("C4")), 1, "chord:0:D7"),
      ).toBeDefined();
    });

    it("opens none from where the triad began where the root is struck again with the seventh", () => {
      expect(
        hypothesisAt(snapshotsOf(thenOnBeatTwo("D3", "C4")), 1, "chord:0:D7"),
      ).toBeUndefined();
    });

    describe("over the triad's third in the bass, after I–IV–V–I in C major", () => {
      const block = (at: number, names: readonly string[]): TestEvent => ({
        at,
        notes: names.map((name) => ({ name, length: 0.25 })),
      });
      /** I, IV, V and I in C major, one beat each, then the events given, from the next measure on. */
      const inCMajor = (then: readonly TestEvent[]): readonly TestEvent[] => [
        block(0, ["C3", "E4", "G4", "C5"]),
        block(0.25, ["F3", "F4", "A4", "C5"]),
        block(0.5, ["G3", "D4", "G4", "B4"]),
        block(0.75, ["C3", "E4", "G4", "C5"]),
        ...then.map((each) => ({ ...each, at: each.at + 1 })),
      ];
      /** The given notes held for three beats in the left hand, then one note struck on the second beat and the seventh, F5 unless given, on the third. */
      const over = (
        held: readonly string[],
        beatTwo: string,
        seventh = "F5",
      ): readonly TestEvent[] =>
        inCMajor([
          {
            at: 0,
            notes: held.map((name) => ({
              name,
              length: 0.75,
              hand: "LeftHand" as const,
            })),
          },
          block(0.25, [beatTwo]),
          block(0.5, [seventh]),
        ]);

      it("opens V⁷ from where the triad began, where its root was heard within the triad", () => {
        expect(
          hypothesisAt(snapshotsOf(over(["B3", "D4"], "G5")), 6, "chord:4:G7"),
        ).toBeDefined();
      });

      it("opens none where its root has not been heard", () => {
        expect(
          hypothesisAt(snapshotsOf(over(["B3", "D4"], "D5")), 6, "chord:4:G7"),
        ).toBeUndefined();
      });

      it("opens none where the note struck is not spelled as the seventh", () => {
        expect(
          hypothesisAt(
            snapshotsOf(over(["B3", "D4"], "G5", "E#5")),
            6,
            "chord:4:G7",
          ),
        ).toBeUndefined();
      });

      it("opens none over the tonic triad of the key", () => {
        expect(
          hypothesisAt(
            snapshotsOf(over(["E3", "G3"], "C5", "Bb4")),
            6,
            "chord:3:C7",
          ),
        ).toBeUndefined();
      });

      it("opens none where a note outside the seventh chord was struck within the triad", () => {
        const withNeighbour = inCMajor([
          {
            at: 0,
            notes: [
              { name: "B3", length: 0.75, hand: "LeftHand" },
              { name: "D4", length: 0.75, hand: "LeftHand" },
            ],
          },
          { at: 0.25, notes: [{ name: "G5", length: 1 / 8 }] },
          { at: 0.375, notes: [{ name: "A5", length: 1 / 16 }] },
          { at: 0.4375, notes: [{ name: "G5", length: 1 / 16 }] },
          block(0.5, ["F5"]),
        ]);
        expect(
          hypothesisAt(snapshotsOf(withNeighbour), 8, "chord:4:G7"),
        ).toBeUndefined();
      });
    });
  });

  describe("where a major triad's seventh proves no decoration", () => {
    const block = (at: number, names: readonly string[]): TestEvent => ({
      at,
      notes: names.map((name) => ({ name, length: 0.25 })),
    });
    /** A sixteenth in the right hand, with a left-hand note of the given length where one is given, from the second beat of the second measure. */
    const sixteenth = (
      at: number,
      name: string,
      left?: Readonly<{ name: string; length: number }>,
    ): TestEvent => ({
      at: 1 + 1 / 8 + at,
      notes: [
        { name, length: 1 / 16 },
        ...(left === undefined ? [] : [{ ...left, hand: "LeftHand" as const }]),
      ],
    });
    /**
     * I–IV–V–I in C major, then C major broken over C3, E3 and G3, and the seventh F6 struck over B2 on the third beat, followed by the notes given.
     * After K311/3, m. 35: G and B open G/B, and F6, its seventh, is struck with them.
     */
    const thenFrom = (...after: readonly string[]): readonly TestEvent[] => [
      block(0, ["C3", "E4", "G4", "C5"]),
      block(0.25, ["F3", "F4", "A4", "C5"]),
      block(0.5, ["G3", "D4", "G4", "B4"]),
      block(0.75, ["C3", "E4", "G4", "C5"]),
      sixteenth(0, "E6", { name: "C3", length: 1 / 8 }),
      sixteenth(1 / 16, "D6"),
      sixteenth(1 / 8, "C6", { name: "E3", length: 1 / 8 }),
      sixteenth(3 / 16, "E6"),
      sixteenth(1 / 4, "D6", { name: "G3", length: 1 / 8 }),
      sixteenth(5 / 16, "C6"),
      sixteenth(3 / 8, "F6", { name: "B2", length: 1 / 4 }),
      ...after.map((name, index) => sixteenth(7 / 16 + index / 16, name)),
    ];

    it("opens the dominant seventh chord from the seventh, where it falls by step", () => {
      expect(
        hypothesisAt(snapshotsOf(thenFrom("E6", "D6")), 11, "chord:10:G7"),
      ).toBeDefined();
    });

    it("opens none where the seventh leaps away", () => {
      expect(
        hypothesisAt(snapshotsOf(thenFrom("D6", "B5")), 11, "chord:10:G7"),
      ).toBeUndefined();
    });
  });

  describe("from a dominant seventh chord's root struck within a diminished triad of its upper notes", () => {
    /** D4 and the given note, then F5, G5 and F5, an eighth each, after Mozart, K. 283, I, m. 2. */
    const thenRoot = (upper: string): readonly TestEvent[] => [
      {
        at: 0,
        notes: [
          { name: "D4", length: 1 / 8, hand: "LeftHand" },
          { name: upper, length: 1 / 8 },
        ],
      },
      ...["F5", "G5", "F5"].map((name, index) => ({
        at: (index + 1) / 8,
        notes: [{ name, length: 1 / 8 }],
      })),
    ];

    it("opens the dominant seventh chord from where the triad began", () => {
      expect(
        hypothesisAt(snapshotsOf(thenRoot("B4")), 2, "chord:0:G7"),
      ).toBeDefined();
    });

    it("opens none where no two of the triad's notes sound together", () => {
      const apart: readonly TestEvent[] = [
        { at: 0, notes: [{ name: "D4", length: 1 / 16, hand: "LeftHand" }] },
        { at: 1 / 16, notes: [{ name: "B4", length: 1 / 16 }] },
        ...["F5", "G5"].map((name, index) => ({
          at: (index + 1) / 8,
          notes: [{ name, length: 1 / 8 }],
        })),
      ];
      expect(hypothesisAt(snapshotsOf(apart), 3, "chord:0:G7")).toBeUndefined();
    });

    it("opens none where a note outside the seventh chord sounds with the triad", () => {
      expect(
        hypothesisAt(snapshotsOf(thenRoot("A4")), 2, "chord:0:G7"),
      ).toBeUndefined();
    });
  });

  describe("where a six-four resolves", () => {
    const left = (name: string, length: number) => ({
      name,
      length,
      hand: "LeftHand" as const,
    });
    const right = (name: string, length: number) => ({ name, length });
    /**
     * ii⁶ in B♭ major, then a six-four over F3 whose sixth, D4 in the left hand, and fourth, B♭4, fall to C4 and A4 half a beat later,
     * which are struck again over F3 on the next beat, then I.
     */
    const sixFourOverF: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          left("Eb3", 0.25),
          right("Eb4", 0.25),
          right("G4", 0.25),
          right("C5", 0.25),
        ],
      },
      {
        at: 0.25,
        notes: [left("F3", 0.5), left("D4", 0.125), right("Bb4", 0.125)],
      },
      { at: 0.375, notes: [left("C4", 0.125), right("A4", 0.125)] },
      { at: 0.5, notes: [left("C4", 0.25), right("A4", 0.25)] },
      {
        at: 0.75,
        notes: [
          left("Bb2", 0.25),
          right("D4", 0.25),
          right("F4", 0.25),
          right("Bb4", 0.25),
        ],
      },
    ];

    it("opens the chord on the six-four's bass from where its fourth and sixth resolve", () => {
      expect(
        hypothesisAt(snapshotsOf(sixFourOverF), 3, "chord:2:F"),
      ).toBeDefined();
    });

    const struck = (
      at: number,
      length: number,
      lower: readonly string[],
      upper: readonly string[],
    ) => ({
      at,
      notes: [
        ...lower.map((name) => left(name, length)),
        ...upper.map((name) => right(name, length)),
      ],
    });
    /**
     * A pedal six-four in F major after Kostka, Payne & Almén, p. 139: V⁷, then I over F, whose third and fifth step up to B♭ and D over F3 and back,
     * then vii°⁷ over F3, whose B♭s and G a step below the resolving C and A pass on down by step, then I.
     */
    const pedalSixFourPassingOn: readonly TestEvent[] = [
      struck(0, 0.25, ["C3"], ["E4", "G4", "Bb4"]),
      struck(0.25, 0.125, ["F2"], ["C5"]),
      struck(0.375, 0.125, ["F3", "A3", "C4"], ["F4"]),
      struck(0.5, 0.125, ["F3", "Bb3", "D4"], ["F4", "D5"]),
      struck(0.625, 0.125, ["F3", "A3", "C4"], ["F4", "C5"]),
      struck(
        0.75,
        0.25,
        ["F3", "G3", "Bb3", "Db4", "E4"],
        ["G4", "Bb4", "Db5", "E5"],
      ),
    ];

    it("opens the chord on the six-four's bass from where its fourth and sixth resolve, where the notes after them pass on down by step", () => {
      expect(
        hypothesisAt(snapshotsOf(pedalSixFourPassingOn), 5, "chord:4:F"),
      ).toBeDefined();
    });

    it("keeps the six-four open past its resolution where the notes after it pass on down by step", () => {
      expect(
        chordAt(snapshotsOf(pedalSixFourPassingOn), 5, "chord:3:B♭")?.end,
      ).toBe(5);
    });
  });

  describe("where notes held over a new bass resolve into the chord on it", () => {
    const left = (name: string, length: number) => ({
      name,
      length,
      hand: "LeftHand" as const,
    });
    const right = (name: string, length: number) => ({ name, length });
    /**
     * V⁷ in E♭ major from the given time, then E♭3 arrives in the bass a beat later under A♭3, D4 and F4 struck again from it,
     * which resolve another beat later to G3 and E♭4 over E♭3 struck again.
     */
    const suspendedOverTonic = (
      bass: string,
      at: number,
    ): readonly TestEvent[] => [
      {
        at,
        notes: [
          left(bass, 0.25),
          left("Ab3", 0.25),
          right("D4", 0.25),
          right("F4", 0.25),
        ],
      },
      {
        at: at + 0.25,
        notes: [
          left("Eb3", 0.25),
          left("Ab3", 0.25),
          right("D4", 0.25),
          right("F4", 0.25),
        ],
      },
      {
        at: at + 0.5,
        notes: [left("Eb3", 0.25), left("G3", 0.25), right("Eb4", 0.25)],
      },
    ];

    it("opens that chord from where the bass arrived", () => {
      expect(
        hypothesisAt(
          snapshotsOf(suspendedOverTonic("Bb2", 0.25)),
          2,
          "chord:1:E♭",
        ),
      ).toBeDefined();
    });

    it("does not open it where the bass was already sounding, as a pedal", () => {
      expect(
        hypothesisAt(
          snapshotsOf(suspendedOverTonic("Eb2", 0.25)),
          2,
          "chord:1:E♭",
        ),
      ).toBeUndefined();
    });

    it("does not open it where no dominant of the bass comes before", () => {
      /** G major, then F2 arrives under G4, B4 and D5 struck again, which fall to F4, A4 and C5 a beat later. */
      const afterSupertonic: readonly TestEvent[] = [
        {
          at: 0.25,
          notes: [
            left("G2", 0.25),
            right("G4", 0.25),
            right("B4", 0.25),
            right("D5", 0.25),
          ],
        },
        {
          at: 0.5,
          notes: [
            left("F2", 0.25),
            right("G4", 0.25),
            right("B4", 0.25),
            right("D5", 0.25),
          ],
        },
        {
          at: 0.75,
          notes: [
            left("F2", 0.25),
            right("F4", 0.25),
            right("A4", 0.25),
            right("C5", 0.25),
          ],
        },
      ];
      expect(
        hypothesisAt(snapshotsOf(afterSupertonic), 2, "chord:1:F"),
      ).toBeUndefined();
    });

    it("does not open it where the bass arrives on a weaker beat than the resolution", () => {
      expect(
        hypothesisAt(
          snapshotsOf(suspendedOverTonic("Bb2", 0)),
          2,
          "chord:1:E♭",
        ),
      ).toBeUndefined();
    });

    it("opens that chord where the bass alone moves to another of its members before the held notes resolve", () => {
      /** As above, with B♭2 struck alone under the held notes between E♭3's arrival and their resolution. */
      const bassBetween: readonly TestEvent[] = [
        {
          at: 0.25,
          notes: [
            left("Bb2", 0.25),
            left("Ab3", 0.25),
            right("D4", 0.25),
            right("F4", 0.25),
          ],
        },
        {
          at: 0.5,
          notes: [
            left("Eb3", 0.125),
            left("Ab3", 0.25),
            right("D4", 0.25),
            right("F4", 0.25),
          ],
        },
        { at: 0.625, notes: [left("Bb2", 0.125)] },
        {
          at: 0.75,
          notes: [left("Eb3", 0.25), left("G3", 0.25), right("Eb4", 0.25)],
        },
      ];
      expect(
        hypothesisAt(snapshotsOf(bassBetween), 3, "chord:1:E♭"),
      ).toBeDefined();
    });

    it("opens that chord where the bass arrives on a beat as strong as the resolution", () => {
      expect(
        hypothesisAt(
          snapshotsOf(suspendedOverTonic("Bb2", 0.125)),
          2,
          "chord:1:E♭",
        ),
      ).toBeDefined();
    });

    /**
     * B♭2, D4 and D5 on the last beat of a measure, then E♭3 arrives on the next downbeat under the given notes, held for the given time,
     * with B♭2 struck alone under them on each beat until the given notes are struck over E♭2.
     */
    const resolvedOverTonic = (
      upper: readonly string[],
      resolution: readonly string[],
      resolvedAt: number,
    ): readonly TestEvent[] => [
      {
        at: 0.75,
        notes: [left("Bb2", 0.25), right("D4", 0.25), right("D5", 0.25)],
      },
      {
        at: 1,
        notes: [
          left("Eb3", 0.25),
          ...upper.map((name) => right(name, resolvedAt - 1)),
        ],
      },
      ...Array.from({ length: (resolvedAt - 1.25) / 0.25 }, (_, index) => ({
        at: 1.25 + index * 0.25,
        notes: [left("Bb2", 0.25)],
      })),
      {
        at: resolvedAt,
        notes: [left("Eb2", 0.25), ...resolution.map((name) => right(name, 1))],
      },
    ];

    it("opens that chord where the held notes resolve later than a beat, within the measure", () => {
      const resolvedLater = resolvedOverTonic(
        ["Ab3", "D4"],
        ["G3", "Eb4"],
        1.5,
      );
      expect(
        hypothesisAt(snapshotsOf(resolvedLater), 3, "chord:1:E♭"),
      ).toBeDefined();
    });

    it("does not open it where the held notes resolve only in the next measure", () => {
      const resolvedNextMeasure = resolvedOverTonic(
        ["Ab3", "D4"],
        ["G3", "Eb4"],
        2,
      );
      expect(
        hypothesisAt(snapshotsOf(resolvedNextMeasure), 5, "chord:1:E♭"),
      ).toBeUndefined();
    });

    it("opens that chord where a held note rises a whole step to its third", () => {
      const risingToThird = resolvedOverTonic(
        ["D4", "F4"],
        ["Eb4", "G4"],
        1.25,
      );
      expect(
        hypothesisAt(snapshotsOf(risingToThird), 2, "chord:1:E♭"),
      ).toBeDefined();
    });

    it("opens that chord where a note leapt to as the bass arrives falls by step into it", () => {
      const leaptTo = resolvedOverTonic(["D4", "Ab4"], ["Eb4", "G4"], 1.25);
      expect(hypothesisAt(snapshotsOf(leaptTo), 2, "chord:1:E♭")).toBeDefined();
    });
  });

  it("opens the tonic heard without its root where the dominant before resolves to it", () => {
    /** I and V in B♭ major, then D and F over D3, which are I⁶ without its root or iii without its fifth. */
    const afterDominant: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "Bb2", length: 0.25, hand: "LeftHand" },
          { name: "D4", length: 0.25 },
          { name: "F4", length: 0.25 },
          { name: "Bb4", length: 0.25 },
        ],
      },
      {
        at: 0.25,
        notes: [
          { name: "F3", length: 0.25, hand: "LeftHand" },
          { name: "A4", length: 0.25 },
          { name: "C5", length: 0.25 },
        ],
      },
      {
        at: 0.5,
        notes: [
          { name: "D3", length: 0.5, hand: "LeftHand" },
          { name: "F4", length: 0.25 },
        ],
      },
      { at: 0.75, notes: [{ name: "D5", length: 0.125 }] },
    ];
    expect(
      hypothesisAt(snapshotsOf(afterDominant), 3, "chord:2:B♭"),
    ).toBeDefined();
  });
});

describe("boundedRivals", () => {
  it("ends a chord that has ended since the beat began where a chord opened from the beat's start begins", () => {
    expect(
      hypothesisAt(
        snapshotsOf(brokenChord("F3L", "A4", "C5", "A4", "F4", "D5", "Bb3L")),
        6,
        "chord:0-4:F",
      ),
    ).toBeDefined();
  });
});

describe("openedChords where a chord heard in full holds the notes struck", () => {
  const right = (name: string, length: number) => ({ name, length });
  const left = (name: string, length: number) => ({
    name,
    length,
    hand: "LeftHand" as const,
  });
  /** C with a seventh, then G⁷, then C and E over C with no fifth, after Beethoven, WoO 75, theme, mm. 30–32. */
  const toTonicWithoutFifth: readonly TestEvent[] = [
    { at: 0, notes: [right("C5", 0.25), left("E3", 0.125), left("C3", 0.25)] },
    { at: 0.125, notes: [left("G3", 0.125)] },
    {
      at: 0.25,
      notes: [right("G5", 0.0625), left("E3", 0.125), left("C3", 0.25)],
    },
    { at: 0.3125, notes: [right("F5", 0.0625)] },
    { at: 0.375, notes: [right("E5", 0.0625), left("G3", 0.125)] },
    { at: 0.4375, notes: [right("D5", 0.0625)] },
    {
      at: 0.5,
      notes: [right("C5", 0.0625), left("E3", 0.125), left("C3", 0.25)],
    },
    { at: 0.5625, notes: [right("B4", 0.0625)] },
    { at: 0.625, notes: [right("C5", 0.0625), left("G3", 0.125)] },
    { at: 0.6875, notes: [right("E5", 0.0625)] },
    {
      at: 0.75,
      notes: [right("D5", 0.0625), left("F3", 0.125), left("G2", 0.25)],
    },
    { at: 0.8125, notes: [right("C5", 0.0625)] },
    { at: 0.875, notes: [right("D5", 0.0625), left("G3", 0.125)] },
    { at: 0.9375, notes: [right("B4", 0.0625)] },
    {
      at: 1,
      notes: [right("C5", 0.125), left("E3", 0.125), left("C3", 0.125)],
    },
    { at: 1.25, notes: [right("A4", 0.25), right("C5", 0.25)] },
  ];

  it("opens a chord heard in part from its notes once the ranking sets that chord aside", () => {
    const hypothesis = hypothesisAt(
      snapshotsOf(toTonicWithoutFifth),
      14,
      "chord:14:C",
    );
    expect(hypothesis !== undefined && isLive(hypothesis)).toBe(true);
  });
});

describe("openedChords after a rest of more than a second", () => {
  const right = (name: string, length: number) => ({ name, length });
  const left = (name: string, length: number) => ({
    name,
    length,
    hand: "LeftHand" as const,
  });
  /** D major over A2, a rest of 1.2 seconds, then C♯3 and C♯5: the chord on A that the bass before the rest makes with C♯, after Mozart, K. 284, i, mm. 7–8. */
  const bassBeforeRest: readonly TestEvent[] = [
    { at: 0, notes: [left("A2", 0.25), right("D4", 0.25), right("F#4", 0.25)] },
    { at: 0.75, notes: [left("C#3", 0.25), right("C#5", 0.25)] },
  ];
  /** The same, with D3 in the bass and the A before the rest in the right hand, above the C♯ that follows it. */
  const upperBeforeRest: readonly TestEvent[] = [
    { at: 0, notes: [left("D3", 0.25), right("F#4", 0.25), right("A4", 0.25)] },
    { at: 0.75, notes: [left("C#3", 0.25), right("C#5", 0.25)] },
  ];
  /** Whether a chord on A opens holding the A struck before the rest. */
  const holdsAFromBeforeRest = (events: readonly TestEvent[]) => {
    const snapshot = snapshotsOf(events)[1];
    const before = (snapshot?.heard.notes ?? [])
      .filter((note) => note.eventIndex === 0 && note.pitchClass === 9)
      .map((note) => note.id);
    return [...(snapshot?.hypotheses.values() ?? [])].some(
      (each) =>
        each.kind === "Chord" &&
        each.id.endsWith(":A") &&
        each.memberIds.some((id) => before.includes(id)),
    );
  };

  it("counts the bass note heard before the rest toward the chord", () => {
    expect(holdsAFromBeforeRest(bassBeforeRest)).toBe(true);
  });

  it("does not count an upper part's note heard before the rest", () => {
    expect(holdsAFromBeforeRest(upperBeforeRest)).toBe(false);
  });
});

describe("openedChords after a dominant seventh chord over its root", () => {
  /** E minor for a measure, then C, E, G and B♭ over C2 for a measure, then the given upper notes, B, D♯ and F♯ unless given, over the given bass. */
  const passage = (
    bassAfter: string,
    upperAfter: readonly string[] = ["B4", "D#4", "F#4"],
  ): readonly TestEvent[] => [
    {
      at: 0,
      notes: [
        { name: "E4", length: 1 },
        { name: "G4", length: 1 },
        { name: "B4", length: 1 },
        { name: "E2", length: 1, hand: "LeftHand" },
      ],
    },
    {
      at: 1,
      notes: [
        { name: "E4", length: 1 },
        { name: "G4", length: 1 },
        { name: "Bb4", length: 1 },
        { name: "C2", length: 1, hand: "LeftHand" },
      ],
    },
    {
      at: 2,
      notes: [
        ...upperAfter.map((name) => ({ name, length: 1 })),
        { name: bassAfter, length: 1, hand: "LeftHand" },
      ],
    },
  ];

  /** Whether a German augmented sixth chord is heard from the seventh chord's start once the last chord is struck. */
  const isGermanSixthHeard = (
    bassAfter: string,
    upperAfter?: readonly string[],
  ) =>
    [
      ...(snapshotsOf(passage(bassAfter, upperAfter))
        .at(-1)
        ?.hypotheses.values() ?? []),
    ].some(
      (each) =>
        each.kind === "Chord" &&
        each.start === 1 &&
        each.chord.quality === "GermanSixth",
    );

  it("opens the German augmented sixth chord of its notes where its bass falls a half step", () => {
    expect(isGermanSixthHeard("B1")).toBe(true);
  });

  it("opens the German augmented sixth chord where it moves to the tonic six-four", () => {
    expect(isGermanSixthHeard("B1", ["E4", "G4", "B4"])).toBe(true);
  });

  it("opens no augmented sixth chord where its bass moves elsewhere", () => {
    expect(isGermanSixthHeard("F#2")).toBe(false);
  });

  it("opens no augmented sixth chord where the notes over the falling bass are not V or the six-four", () => {
    expect(isGermanSixthHeard("B1", ["D4", "G4", "B4"])).toBe(false);
  });
});

/** C major, then a line of sixteenths over a measure, each eighth beginning with its note in three octaves, then I⁶. */
const lineInOctaves = (names: readonly string[]): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      { name: "C3", length: 1, hand: "LeftHand" },
      { name: "E4", length: 1 },
      { name: "G4", length: 1 },
      { name: "C5", length: 1 },
    ],
  },
  ...names.map(
    (name, index): TestEvent => ({
      at: 1 + index / 16,
      notes:
        index % 2 === 0
          ? [
              { name: `${name}4`, length: 1 / 16 },
              { name: `${name}3`, length: 1 / 8, hand: "LeftHand" },
              { name: `${name}2`, length: 1 / 8, hand: "LeftHand" },
            ]
          : [
              {
                name: `${name}${"CDEF".includes(name) ? 5 : 4}`,
                length: 1 / 16,
              },
            ],
    }),
  ),
  {
    at: 2,
    notes: [
      { name: "E3", length: 1, hand: "LeftHand" },
      { name: "E4", length: 1 },
      { name: "G4", length: 1 },
      { name: "C5", length: 1 },
    ],
  },
];

describe("openedFromLoneLines", () => {
  describe("where a beat begins with C alone in octaves after vii°, which does not hold it", () => {
    const passage = lineInOctaves([
      ...["A", "C", "B", "D", "C", "D", "B", "C"],
      ...["A", "C", "B", "D", "C", "E", "D", "F"],
    ]);

    it("hears I from that beat as a chord of its own", () => {
      const snapshot = snapshotsOf(passage).at(-1);
      expect(snapshot?.hypotheses.get("chord:5:C")?.status).toBe("Ended");
    });
  });
});
