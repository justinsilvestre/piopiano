import * as Fingering from "#state/scales/fingering.ts";
import type { Range, Shape } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Level from "#state/scales/level.ts";
import * as Pitches from "#state/scales/pitches.ts";
import * as Requirements from "#state/scales/requirements.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

function spelled(letter: Letter, alteration: number): Spelling {
  return { letter, alteration };
}

function oneHand(
  hand: Hand,
  shape: Shape,
  start: Spelling,
  range: Range,
): Item.Item {
  return { shape, start, hands: { kind: "OneHand", value: hand }, range };
}

/** Every finger of the hand, one for each note, in order. */
function fingersOf(hand: Hand, item: Item.Item): (number | undefined)[] {
  const steps = Fingering.fingers(item, Pitches.steps(item));
  return (hand === "RightHand" ? steps.right : steps.left).flat();
}

function printedOf(item: Item.Item): (number | undefined)[] {
  const steps = Pitches.steps(item);
  return Fingering.printed(
    steps.right,
    Fingering.fingers(item, steps).right,
  ).flat();
}

function known(fingers: number[]): (number | undefined)[] {
  return fingers;
}

function isFingered(shape: Shape): boolean {
  return !["ScaleInThirds", "ScaleInSixths", "WholeTone"].includes(shape.kind);
}

/** Every finger of both hands, leaving out the key note that ends a dominant seventh. */
function unresolved(item: Item.Item): (number | undefined)[] {
  const dropLast = (fingers: (number | undefined)[]): (number | undefined)[] =>
    item.shape.kind === "DominantSeventh"
      ? fingers.slice(0, Math.max(0, fingers.length - 1))
      : fingers;
  return [
    ...dropLast(fingersOf("RightHand", item)),
    ...dropLast(fingersOf("LeftHand", item)),
  ];
}

describe("Scales.Fingering", () => {
  describe("fingers", () => {
    it("fingers C major in the right hand in groups of three and four, with the little finger at the top", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            { kind: "Scale", value: { kind: "Major" } },
            spelled("C", 0),
            { kind: "Octaves", value: 1 },
          ),
        ),
      ).toEqual(known([1, 2, 3, 1, 2, 3, 4, 5, 4, 3, 2, 1, 3, 2, 1]));
    });

    it("fingers C major in the left hand from the little finger", () => {
      expect(
        fingersOf(
          "LeftHand",
          oneHand(
            "LeftHand",
            { kind: "Scale", value: { kind: "Major" } },
            spelled("C", 0),
            { kind: "Octaves", value: 1 },
          ),
        ),
      ).toEqual(known([5, 4, 3, 2, 1, 3, 2, 1, 2, 3, 1, 2, 3, 4, 5]));
    });

    it("starts B major in the left hand on the fourth finger", () => {
      expect(
        fingersOf(
          "LeftHand",
          oneHand(
            "LeftHand",
            { kind: "Scale", value: { kind: "Major" } },
            spelled("B", 0),
            { kind: "Octaves", value: 2 },
          ),
        ).slice(0, 1),
      ).toEqual([4]);
    });

    it("starts B-flat major in the right hand on the fourth finger, as the source prints it first", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            { kind: "Scale", value: { kind: "Major" } },
            spelled("B", -1),
            { kind: "Octaves", value: 2 },
          ),
        ).slice(0, 1),
      ).toEqual([4]);
    });

    it("fingers a natural minor scale as the melodic minor coming down", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            {
              kind: "Scale",
              value: { kind: "Minor", value: "Natural" },
            },
            spelled("A", 0),
            { kind: "Octaves", value: 1 },
          ),
        ),
      ).toEqual(known([1, 2, 3, 1, 2, 3, 4, 5, 4, 3, 2, 1, 3, 2, 1]));
    });

    it("turns at the top of F-sharp melodic minor on the finger of the way down", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            {
              kind: "Scale",
              value: { kind: "Minor", value: "Melodic" },
            },
            spelled("F", 1),
            { kind: "Octaves", value: 1 },
          ),
        ).slice(7, 8),
      ).toEqual([3]);
    });

    it("fingers the C major arpeggio in the right hand 1 2 3, with the little finger at the top", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            {
              kind: "Arpeggio",
              tonality: { kind: "Major" },
              inversion: "RootPosition",
            },
            spelled("C", 0),
            { kind: "Octaves", value: 2 },
          ),
        ),
      ).toEqual(known([1, 2, 3, 1, 2, 3, 5, 3, 2, 1, 3, 2, 1]));
    });

    it("fingers the C major arpeggio in the left hand 5 4 2 1", () => {
      expect(
        fingersOf(
          "LeftHand",
          oneHand(
            "LeftHand",
            {
              kind: "Arpeggio",
              tonality: { kind: "Major" },
              inversion: "RootPosition",
            },
            spelled("C", 0),
            { kind: "Octaves", value: 1 },
          ),
        ),
      ).toEqual(known([5, 4, 2, 1, 2, 4, 5]));
    });

    it("fingers the first inversion of the C major arpeggio in the right hand 1 2 4", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            {
              kind: "Arpeggio",
              tonality: { kind: "Major" },
              inversion: "FirstInversion",
            },
            spelled("C", 0),
            { kind: "Octaves", value: 1 },
          ),
        ).slice(0, 3),
      ).toEqual(known([1, 2, 4]));
    });

    it("fingers the dominant seventh of C in the right hand 1 2 3 4 from G", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand("RightHand", { kind: "DominantSeventh" }, spelled("C", 0), {
            kind: "Octaves",
            value: 1,
          }),
        ).slice(0, 4),
      ).toEqual(known([1, 2, 3, 4]));
    });

    it("leaves the key note that ends a dominant seventh without a finger", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand("RightHand", { kind: "DominantSeventh" }, spelled("C", 0), {
            kind: "Octaves",
            value: 1,
          }),
        ).slice(-1),
      ).toEqual([undefined]);
    });

    it("starts the diminished seventh on G-sharp in the right hand on the fourth finger, with the thumb on B", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand("RightHand", { kind: "DiminishedSeventh" }, spelled("G", 1), {
            kind: "Octaves",
            value: 1,
          }),
        ).slice(0, 4),
      ).toEqual(known([4, 1, 2, 3]));
    });

    it("fingers a chromatic scale in the right hand with the third finger on black keys and the second on F and C", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand("RightHand", { kind: "Chromatic" }, spelled("C", 0), {
            kind: "Octaves",
            value: 1,
          }),
        ).slice(0, 13),
      ).toEqual(known([1, 3, 1, 3, 1, 2, 3, 1, 3, 1, 3, 1, 2]));
    });

    it("starts a chromatic scale on C in the left hand on the fourth finger", () => {
      expect(
        fingersOf(
          "LeftHand",
          oneHand("LeftHand", { kind: "Chromatic" }, spelled("C", 0), {
            kind: "Octaves",
            value: 1,
          }),
        ).slice(0, 1),
      ).toEqual([4]);
    });

    it("puts the left hand of a contrary-motion scale over a fifth in five-finger position", () => {
      expect(
        fingersOf("LeftHand", {
          shape: { kind: "Scale", value: { kind: "Major" } },
          start: spelled("C", 0),
          hands: {
            kind: "Together",
            motion: "Contrary",
            left: spelled("C", 0),
            right: spelled("C", 0),
          },
          range: { kind: "Fifth" },
        }),
      ).toEqual(known([1, 2, 3, 4, 5, 4, 3, 2, 1]));
    });

    it("fingers an arpeggio over a fifth 1 3 5 in the right hand", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand(
            "RightHand",
            {
              kind: "Arpeggio",
              tonality: { kind: "Major" },
              inversion: "RootPosition",
            },
            spelled("C", 0),
            { kind: "Fifth" },
          ),
        ),
      ).toEqual(known([1, 3, 5, 3, 1]));
    });

    it("gives a scale in thirds no fingering", () => {
      expect(
        fingersOf(
          "RightHand",
          oneHand("RightHand", { kind: "ScaleInThirds" }, spelled("G", 0), {
            kind: "Octaves",
            value: 2,
          }),
        ).every((finger) => finger === undefined),
      ).toBe(true);
    });

    it("fingers every note of every level's scales and arpeggios that have a source fingering", () => {
      expect(
        Level.all
          .flatMap((level) => [...Requirements.forLevel(level)])
          .filter((item) => isFingered(item.shape))
          .filter((item) => unresolved(item).includes(undefined))
          .map(Item.id),
      ).toEqual([]);
    });
  });

  describe("printed", () => {
    it("prints the first and last fingers, the turn, and the fingers on either side of each thumb crossing", () => {
      expect(
        printedOf(
          oneHand(
            "RightHand",
            { kind: "Scale", value: { kind: "Major" } },
            spelled("C", 0),
            { kind: "Octaves", value: 1 },
          ),
        ),
      ).toEqual([
        1,
        undefined,
        3,
        1,
        undefined,
        undefined,
        undefined,
        5,
        undefined,
        undefined,
        undefined,
        1,
        3,
        undefined,
        1,
      ]);
    });
  });
});
