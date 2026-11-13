import type {
  Hands,
  Inversion,
  Item,
  MinorForm,
  Range,
  Shape,
  Tonality,
} from "#state/scales/item.ts";
import type { Pitch } from "#state/scales/pitches.ts";
import * as Pitches from "#state/scales/pitches.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

function natural(letter: Letter): Spelling {
  return { letter, alteration: 0 };
}

function sharp(letter: Letter): Spelling {
  return { letter, alteration: 1 };
}

function flat(letter: Letter): Spelling {
  return { letter, alteration: -1 };
}

function item(shape: Shape, start: Spelling, hands: Hands, range: Range): Item {
  return { shape, start, hands, range };
}

function rightHand(shape: Shape, start: Spelling, range: Range): Item {
  return item(shape, start, { kind: "OneHand", value: "RightHand" }, range);
}

function octaves(value: number): Range {
  return { kind: "Octaves", value };
}

const fifth = { kind: "Fifth" } satisfies Range;
const major = { kind: "Major" } satisfies Tonality;
const scaleMajor = { kind: "Scale", value: major } satisfies Shape;

function minor(value: MinorForm): Tonality {
  return { kind: "Minor", value };
}

function arpeggio(tonality: Tonality, inversion: Inversion): Shape {
  return { kind: "Arpeggio", tonality, inversion };
}

function together(
  motion: "Similar" | "Contrary",
  left: Spelling,
  right: Spelling,
): Hands {
  return { kind: "Together", motion, left, right };
}

/** Writes each step as its notes joined by "+", each note as its letter, accidentals, and octave, such as "F##4" or "Bb3". */
function written(steps: readonly (readonly Pitch[])[]): string[] {
  return steps.map((step) => step.map(noteName).join("+"));
}

function noteName(pitch: Pitch): string {
  const { letter, alteration } = pitch.spelling;
  return (
    letter +
    (alteration > 0 ? "#".repeat(alteration) : "b".repeat(-alteration)) +
    pitch.octave
  );
}

function right(scale: Item): string[] {
  return written(Pitches.steps(scale).right);
}

function left(scale: Item): string[] {
  return written(Pitches.steps(scale).left);
}

function words(notes: string): string[] {
  return notes.split(/\s+/).filter((word) => word !== "");
}

function upAndDown(notes: string): string[] {
  const up = words(notes);
  return [...up, ...[...up].reverse().slice(1)];
}

describe("Scales.Pitches.steps", () => {
  describe("for scales with one hand", () => {
    it("plays C major over one octave up and back down", () => {
      expect(right(rightHand(scaleMajor, natural("C"), octaves(1)))).toEqual(
        upAndDown("C4 D4 E4 F4 G4 A4 B4 C5"),
      );
    });

    it("plays D natural minor with a B flat and a C natural", () => {
      expect(
        right(
          rightHand(
            { kind: "Scale", value: minor("Natural") },
            natural("D"),
            octaves(1),
          ),
        ),
      ).toEqual(upAndDown("D4 E4 F4 G4 A4 Bb4 C5 D5"));
    });

    it("plays D harmonic minor with a C sharp both ways", () => {
      expect(
        right(
          rightHand(
            { kind: "Scale", value: minor("Harmonic") },
            natural("D"),
            octaves(1),
          ),
        ),
      ).toEqual(upAndDown("D4 E4 F4 G4 A4 Bb4 C#5 D5"));
    });

    it("plays D melodic minor with a raised sixth and seventh going up and natural ones coming down", () => {
      expect(
        right(
          rightHand(
            { kind: "Scale", value: minor("Melodic") },
            natural("D"),
            octaves(1),
          ),
        ),
      ).toEqual(words("D4 E4 F4 G4 A4 B4 C#5 D5 C5 Bb4 A4 G4 F4 E4 D4"));
    });

    it("spells the seventh of G sharp harmonic minor as F double sharp", () => {
      expect(
        right(
          rightHand(
            { kind: "Scale", value: minor("Harmonic") },
            sharp("G"),
            octaves(1),
          ),
        ),
      ).toEqual(upAndDown("G#4 A#4 B4 C#5 D#5 E5 F##5 G#5"));
    });

    it("plays a left-hand scale an octave lower than a right-hand one", () => {
      expect(
        left(
          item(
            scaleMajor,
            natural("C"),
            { kind: "OneHand", value: "LeftHand" },
            octaves(1),
          ),
        ),
      ).toEqual(upAndDown("C3 D3 E3 F3 G3 A3 B3 C4"));
    });
  });

  describe("for the number of steps", () => {
    it("has 15 steps over one octave", () => {
      expect(
        right(rightHand(scaleMajor, natural("G"), octaves(1))).length,
      ).toBe(15);
    });

    it("has 29 steps over two octaves", () => {
      expect(
        right(rightHand(scaleMajor, natural("G"), octaves(2))).length,
      ).toBe(29);
    });

    it("has 57 steps over four octaves", () => {
      expect(
        right(rightHand(scaleMajor, natural("G"), octaves(4))).length,
      ).toBe(57);
    });
  });

  describe("for chromatic, whole-tone, and diminished-seventh shapes", () => {
    it("plays a chromatic scale from D with sharps going up and flats coming down", () => {
      expect(
        right(rightHand({ kind: "Chromatic" }, natural("D"), octaves(1))),
      ).toEqual(
        words(
          "D4 D#4 E4 F4 F#4 G4 G#4 A4 A#4 B4 C5 C#5 D5 Db5 C5 B4 Bb4 A4 Ab4 G4 Gb4 F4 E4 Eb4 D4",
        ),
      );
    });

    it("plays a whole-tone scale from C", () => {
      expect(
        right(rightHand({ kind: "WholeTone" }, natural("C"), octaves(1))),
      ).toEqual(words("C4 D4 E4 F#4 G#4 A#4 C5 Bb4 Ab4 Gb4 E4 D4 C4"));
    });

    it("plays a diminished seventh from B as stacked thirds", () => {
      expect(
        right(
          rightHand({ kind: "DiminishedSeventh" }, natural("B"), octaves(1)),
        ),
      ).toEqual(upAndDown("B4 D5 F5 Ab5 B5"));
    });

    it("spells a diminished seventh from B the same way in every octave", () => {
      expect(
        right(
          rightHand({ kind: "DiminishedSeventh" }, natural("B"), octaves(2)),
        ),
      ).toEqual(upAndDown("B3 D4 F4 Ab4 B4 D5 F5 Ab5 B5"));
    });

    it("spells a diminished seventh from B flat without double flats", () => {
      expect(
        right(rightHand({ kind: "DiminishedSeventh" }, flat("B"), octaves(1))),
      ).toEqual(upAndDown("Bb4 Db5 E5 G5 Bb5"));
    });
  });

  describe("for arpeggios and sevenths", () => {
    it("plays a C major arpeggio over a fifth as the key note, third, and fifth and back", () => {
      expect(
        right(rightHand(arpeggio(major, "RootPosition"), natural("C"), fifth)),
      ).toEqual(upAndDown("C4 E4 G4"));
    });

    it("starts a first-inversion arpeggio on the third", () => {
      expect(
        right(
          rightHand(
            arpeggio(minor("Harmonic"), "FirstInversion"),
            natural("A"),
            octaves(1),
          ),
        ),
      ).toEqual(upAndDown("C4 E4 A4 C5"));
    });

    it("starts a second-inversion arpeggio on the fifth", () => {
      expect(
        right(
          rightHand(
            arpeggio(major, "SecondInversion"),
            natural("C"),
            octaves(1),
          ),
        ),
      ).toEqual(upAndDown("G4 C5 E5 G5"));
    });

    it("plays a dominant seventh in D from A and ends on D", () => {
      expect(
        right(rightHand({ kind: "DominantSeventh" }, natural("D"), octaves(1))),
      ).toEqual(words("A4 C#5 E5 G5 A5 G5 E5 C#5 D5"));
    });
  });

  describe("for scales in thirds and sixths", () => {
    it("plays G major in thirds with the key note as the lower note", () => {
      expect(
        right(
          rightHand({ kind: "ScaleInThirds" }, natural("G"), octaves(2)),
        ).slice(0, 3),
      ).toEqual(["G3+B3", "A3+C4", "B3+D4"]);
    });

    it("plays C major in sixths with the key note as the upper note", () => {
      expect(
        right(
          rightHand({ kind: "ScaleInSixths" }, natural("C"), octaves(2)),
        ).slice(0, 3),
      ).toEqual(["E3+C4", "F3+D4", "G3+E4"]);
    });

    it("comes back to the first step in thirds", () => {
      expect(
        right(
          rightHand({ kind: "ScaleInThirds" }, natural("G"), octaves(2)),
        ).slice(-1),
      ).toEqual(["G3+B3"]);
    });
  });

  describe("for hands together", () => {
    it("plays the right hand of C major in contrary motion over a fifth up from middle C", () => {
      expect(
        right(
          item(
            scaleMajor,
            natural("C"),
            together("Contrary", natural("C"), natural("C")),
            fifth,
          ),
        ),
      ).toEqual(upAndDown("C4 D4 E4 F4 G4"));
    });

    it("plays the left hand of C major in contrary motion over a fifth down from middle C", () => {
      expect(
        left(
          item(
            scaleMajor,
            natural("C"),
            together("Contrary", natural("C"), natural("C")),
            fifth,
          ),
        ),
      ).toEqual(upAndDown("C4 B3 A3 G3 F3"));
    });

    it("plays the hands of a similar-motion scale an octave apart", () => {
      const scale = item(
        scaleMajor,
        natural("C"),
        together("Similar", natural("C"), natural("C")),
        octaves(1),
      );
      expect([left(scale).slice(0, 2), right(scale).slice(0, 2)]).toEqual([
        ["C3", "D3"],
        ["C4", "D4"],
      ]);
    });

    it("starts both hands of a second-inversion arpeggio on the fifth, an octave apart", () => {
      const scale = item(
        arpeggio(minor("Natural"), "SecondInversion"),
        natural("C"),
        together("Similar", natural("C"), natural("C")),
        octaves(4),
      );
      expect([left(scale).slice(0, 2), right(scale).slice(0, 2)]).toEqual([
        ["G1", "C2"],
        ["G2", "C3"],
      ]);
    });

    it("starts both hands of a dominant seventh in D on A and ends them on D", () => {
      const seventh = item(
        { kind: "DominantSeventh" },
        natural("D"),
        together("Similar", natural("D"), natural("D")),
        octaves(4),
      );
      expect(
        [left(seventh), right(seventh)].map((notes) => [
          notes[0],
          notes[notes.length - 1],
        ]),
      ).toEqual([
        ["A1", "D2"],
        ["A2", "D3"],
      ]);
    });

    it("plays the left hand of the chromatic contrary motion from F sharp down with flats", () => {
      expect(
        left(
          item(
            { kind: "Chromatic" },
            sharp("F"),
            together("Contrary", sharp("F"), sharp("A")),
            octaves(2),
          ),
        ).slice(0, 5),
      ).toEqual(["F#4", "F4", "E4", "Eb4", "D4"]);
    });

    it("plays the right hand of the chromatic contrary motion from the A sharp above up with sharps", () => {
      expect(
        right(
          item(
            { kind: "Chromatic" },
            sharp("F"),
            together("Contrary", sharp("F"), sharp("A")),
            octaves(2),
          ),
        ).slice(0, 4),
      ).toEqual(["A#4", "B4", "C5", "C#5"]);
    });

    it("ends the right hand of the chromatic contrary motion on its A sharp", () => {
      expect(
        right(
          item(
            { kind: "Chromatic" },
            sharp("F"),
            together("Contrary", sharp("F"), sharp("A")),
            octaves(2),
          ),
        ).slice(-1),
      ).toEqual(["A#4"]);
    });

    it("starts a scale a third apart with the right hand a third above the left", () => {
      const scale = item(
        { kind: "Scale", value: minor("Harmonic") },
        natural("E"),
        together("Similar", natural("E"), natural("G")),
        octaves(4),
      );
      expect([left(scale).slice(0, 2), right(scale).slice(0, 2)]).toEqual([
        ["E2", "F#2"],
        ["G2", "A2"],
      ]);
    });

    it("starts a scale a sixth apart with the right hand on the key note a sixth above the left", () => {
      const scale = item(
        scaleMajor,
        natural("C"),
        together("Similar", natural("E"), natural("C")),
        octaves(4),
      );
      expect([left(scale).slice(0, 2), right(scale).slice(0, 2)]).toEqual([
        ["E2", "F2"],
        ["C3", "D3"],
      ]);
    });
  });
});
