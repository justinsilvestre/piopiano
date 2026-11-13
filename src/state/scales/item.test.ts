import type {
  Inversion,
  Item as ItemType,
  MinorForm,
  Motion,
  Range,
  Shape,
  Tonality,
} from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

const major: Tonality = { kind: "Major" };
const minor = (value: MinorForm): Tonality => ({ kind: "Minor", value });
const scale = (value: Tonality): Shape => ({ kind: "Scale", value });
const arpeggio = (tonality: Tonality, inversion: Inversion): Shape => ({
  kind: "Arpeggio",
  tonality,
  inversion,
});
const chromatic: Shape = { kind: "Chromatic" };
const octaves = (value: number): Range => ({ kind: "Octaves", value });
const fifth: Range = { kind: "Fifth" };

function oneHand(
  shape: Shape,
  start: Spelling,
  hand: Hand,
  range: Range,
): ItemType {
  return { shape, start, hands: { kind: "OneHand", value: hand }, range };
}

function together(
  motion: Motion,
  shape: Shape,
  left: Spelling,
  right: Spelling,
  range: Range,
): ItemType {
  return {
    shape,
    start: left,
    hands: { kind: "Together", motion, left, right },
    range,
  };
}

const natural = (letter: Letter): Spelling => ({ letter, alteration: 0 });
const sharp = (letter: Letter): Spelling => ({ letter, alteration: 1 });
const flat = (letter: Letter): Spelling => ({ letter, alteration: -1 });

describe("Scales.Item", () => {
  describe("id", () => {
    it("names a one-hand scale by its key, hand, and range", () => {
      expect(
        Item.id(oneHand(scale(major), natural("C"), "RightHand", octaves(1))),
      ).toEqual("scale.c-major.right.1-octave");
    });

    it("names the minor form and both hands' starting note", () => {
      expect(
        Item.id(
          together(
            "Similar",
            scale(minor("Harmonic")),
            natural("D"),
            natural("D"),
            octaves(4),
          ),
        ),
      ).toEqual("scale.d-harmonic-minor.together.d.4-octaves");
    });

    it("names a natural minor form too", () => {
      expect(
        Item.id(
          oneHand(
            scale(minor("Natural")),
            natural("D"),
            "LeftHand",
            octaves(1),
          ),
        ),
      ).toEqual("scale.d-natural-minor.left.1-octave");
    });

    it("names each hand's starting note when they differ", () => {
      expect(
        Item.id(
          together("Contrary", chromatic, sharp("F"), sharp("A"), octaves(2)),
        ),
      ).toEqual(
        "chromatic.f-sharp.contrary.left-f-sharp.right-a-sharp.2-octaves",
      );
    });

    it("names an arpeggio's inversion but not its minor form", () => {
      expect(
        Item.id(
          together(
            "Similar",
            arpeggio(minor("Natural"), "FirstInversion"),
            flat("B"),
            flat("B"),
            octaves(4),
          ),
        ),
      ).toEqual(
        "arpeggio-first-inversion.b-flat-minor.together.b-flat.4-octaves",
      );
    });

    it("names a range over a fifth", () => {
      expect(
        Item.id(
          together("Contrary", scale(major), natural("C"), natural("C"), fifth),
        ),
      ).toEqual("scale.c-major.contrary.c.fifth");
    });
  });

  describe("name", () => {
    it("names a scale with hands together as the feature description does", () => {
      expect(
        Item.name(
          together(
            "Similar",
            scale(major),
            natural("G"),
            natural("G"),
            octaves(2),
          ),
        ),
      ).toEqual("G major scale, hands together, two octaves");
    });

    it("leaves out the natural minor form", () => {
      expect(
        Item.name(
          oneHand(
            scale(minor("Natural")),
            natural("D"),
            "RightHand",
            octaves(1),
          ),
        ),
      ).toEqual("D minor scale, right hand, one octave");
    });

    it("names the melodic minor form", () => {
      expect(
        Item.name(
          together(
            "Similar",
            scale(minor("Melodic")),
            sharp("G"),
            sharp("G"),
            octaves(4),
          ),
        ),
      ).toEqual("G♯ melodic minor scale, hands together, four octaves");
    });

    it("names contrary motion over a fifth", () => {
      expect(
        Item.name(
          together("Contrary", scale(major), natural("C"), natural("C"), fifth),
        ),
      ).toEqual(
        "C major scale, hands together in contrary motion, over a fifth",
      );
    });

    it("names a scale a third apart", () => {
      expect(
        Item.name(
          together(
            "Similar",
            scale(minor("Harmonic")),
            sharp("C"),
            natural("E"),
            octaves(4),
          ),
        ),
      ).toEqual(
        "C♯ harmonic minor scale, hands together a third apart, four octaves",
      );
    });

    it("names a scale a sixth apart", () => {
      expect(
        Item.name({
          shape: scale(major),
          start: natural("C"),
          hands: {
            kind: "Together",
            motion: "Similar",
            left: natural("E"),
            right: natural("C"),
          },
          range: octaves(4),
        }),
      ).toEqual("C major scale, hands together a sixth apart, four octaves");
    });

    it("names a chromatic scale's starting note", () => {
      expect(
        Item.name(oneHand(chromatic, natural("D"), "LeftHand", octaves(1))),
      ).toEqual("Chromatic scale from D, left hand, one octave");
    });

    it("names each hand's note when a chromatic scale's hands start apart", () => {
      expect(
        Item.name(
          together("Contrary", chromatic, sharp("F"), sharp("A"), octaves(2)),
        ),
      ).toEqual(
        "Chromatic scale in contrary motion a third apart, left hand from F♯ and right hand from A♯, two octaves",
      );
    });

    it("names a chromatic scale a sixth apart", () => {
      expect(
        Item.name(
          together("Similar", chromatic, flat("E"), natural("C"), octaves(4)),
        ),
      ).toEqual(
        "Chromatic scale a sixth apart, left hand from E♭ and right hand from C, four octaves",
      );
    });

    it("names an arpeggio's inversion", () => {
      expect(
        Item.name(
          together(
            "Similar",
            arpeggio(major, "SecondInversion"),
            sharp("F"),
            sharp("F"),
            octaves(4),
          ),
        ),
      ).toEqual(
        "F♯ major arpeggio in second inversion, hands together, four octaves",
      );
    });

    it("names a dominant seventh by its key", () => {
      expect(
        Item.name(
          together(
            "Similar",
            { kind: "DominantSeventh" },
            flat("A"),
            flat("A"),
            octaves(4),
          ),
        ),
      ).toEqual("Dominant seventh in A♭, hands together, four octaves");
    });

    it("names a diminished seventh by its starting note", () => {
      expect(
        Item.name(
          oneHand(
            { kind: "DiminishedSeventh" },
            natural("B"),
            "RightHand",
            octaves(2),
          ),
        ),
      ).toEqual("Diminished seventh from B, right hand, two octaves");
    });

    it("names a scale in thirds", () => {
      expect(
        Item.name(
          oneHand(
            { kind: "ScaleInThirds" },
            natural("G"),
            "RightHand",
            octaves(2),
          ),
        ),
      ).toEqual("G major scale in thirds, right hand, two octaves");
    });

    it("names a whole-tone scale", () => {
      expect(
        Item.name(
          together(
            "Similar",
            { kind: "WholeTone" },
            flat("E"),
            flat("E"),
            octaves(4),
          ),
        ),
      ).toEqual("Whole-tone scale from E♭, hands together, four octaves");
    });
  });

  describe("kinds", () => {
    it("makes a harmonic minor scale with hands together both kinds", () => {
      expect(
        Item.kinds(
          together(
            "Similar",
            scale(minor("Harmonic")),
            natural("E"),
            natural("E"),
            octaves(2),
          ),
        ),
      ).toEqual(["ScaleHandsTogether", "HarmonicMinorScale"]);
    });

    it("makes a natural minor scale with one hand only a one-hand scale", () => {
      expect(
        Item.kinds(
          oneHand(
            scale(minor("Natural")),
            natural("D"),
            "LeftHand",
            octaves(1),
          ),
        ),
      ).toEqual(["ScaleOneHand"]);
    });

    it("shows a melodic minor scale a sixth apart with scales a sixth apart", () => {
      expect(
        Item.kinds(
          together(
            "Similar",
            scale(minor("Melodic")),
            natural("E"),
            natural("C"),
            octaves(4),
          ),
        ),
      ).toEqual(["ScalesASixthApart", "MelodicMinorScale"]);
    });

    it("makes a scale a third apart its own kind", () => {
      expect(
        Item.kinds(
          together(
            "Similar",
            scale(major),
            natural("G"),
            natural("B"),
            octaves(4),
          ),
        ),
      ).toEqual(["ScalesAThirdApart"]);
    });

    it("makes a contrary-motion scale its own kind", () => {
      expect(
        Item.kinds(
          together("Contrary", scale(major), natural("C"), natural("C"), fifth),
        ),
      ).toEqual(["ContraryMotionScale"]);
    });

    it("makes a chromatic scale with one hand a chromatic scale", () => {
      expect(
        Item.kinds(oneHand(chromatic, natural("D"), "RightHand", octaves(1))),
      ).toEqual(["ChromaticScale"]);
    });

    it("makes a chromatic scale in contrary motion its own kind", () => {
      expect(
        Item.kinds(
          together(
            "Contrary",
            chromatic,
            natural("D"),
            natural("D"),
            octaves(1),
          ),
        ),
      ).toEqual(["ChromaticContraryMotionScale"]);
    });

    it("makes a chromatic scale with hands together its own kind", () => {
      expect(
        Item.kinds(
          together("Similar", chromatic, sharp("F"), sharp("F"), octaves(2)),
        ),
      ).toEqual(["ChromaticScaleHandsTogether"]);
    });

    it("makes a chromatic scale a sixth apart its own kind", () => {
      expect(
        Item.kinds(
          together("Similar", chromatic, flat("E"), natural("C"), octaves(4)),
        ),
      ).toEqual(["ChromaticScaleASixthApart"]);
    });

    it("makes an arpeggio with one hand its own kind", () => {
      expect(
        Item.kinds(
          oneHand(
            arpeggio(major, "RootPosition"),
            natural("C"),
            "LeftHand",
            fifth,
          ),
        ),
      ).toEqual(["ArpeggioOneHand"]);
    });

    it("makes an arpeggio with hands together its own kind", () => {
      expect(
        Item.kinds(
          together(
            "Similar",
            arpeggio(major, "RootPosition"),
            natural("D"),
            natural("D"),
            octaves(2),
          ),
        ),
      ).toEqual(["ArpeggioHandsTogether"]);
    });

    it("makes an arpeggio in first inversion its own kind", () => {
      expect(
        Item.kinds(
          together(
            "Similar",
            arpeggio(major, "FirstInversion"),
            natural("E"),
            natural("E"),
            octaves(4),
          ),
        ),
      ).toEqual(["ArpeggioFirstInversion"]);
    });
  });
});
