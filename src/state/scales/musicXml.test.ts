import { indexes } from "#core/basics.ts";
import type { Item, Range, Shape } from "#state/scales/item.ts";
import * as MusicXml from "#state/scales/musicXml.ts";
import * as Notation from "#state/scales/notation.ts";
import * as Pitches from "#state/scales/pitches.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

function natural(letter: Letter): Spelling {
  return { letter, alteration: 0 };
}

function rightHand(shape: Shape, start: Spelling, range: Range): Item {
  return {
    shape,
    start,
    hands: { kind: "OneHand", value: "RightHand" },
    range,
  };
}

function together(shape: Shape, start: Spelling, range: Range): Item {
  return {
    shape,
    start,
    hands: { kind: "Together", motion: "Similar", left: start, right: start },
    range,
  };
}

const major = { kind: "Scale", value: { kind: "Major" } } satisfies Shape;

const cMajor = rightHand(major, natural("C"), { kind: "Octaves", value: 1 });

function octaves(value: number): Range {
  return { kind: "Octaves", value };
}

/** Writes an item's notes in C major at a tempo, in 4/4 or 2/2 as the beat type says. */
function written(beatType: number, beatsPerMinute: number, item: Item): string {
  const { right, left } = Pitches.steps(item);
  return MusicXml.write({
    title: "Scale & arpeggio",
    key: { tonic: natural("C"), mode: "Major" },
    beats: beatType,
    beatType,
    beatsPerMinute,
    right,
    left,
    fingers: { right: [], left: [] },
  });
}

function count(part: string, whole: string): number {
  return indexes(part, whole).length;
}

function lastMeasure(xml: string): string {
  return xml.split("<measure ").reverse()[0] ?? "";
}

/** Whether every opening tag is closed in order, ignoring the XML declaration and the document type. */
function isWellFormed(xml: string): boolean {
  let stack: string[] | undefined = [];
  for (const match of xml.matchAll(/<(\/?)([A-Za-z][\w-]*)[^>]*?(\/?)>/g)) {
    const [, closing, name, selfClosing] = match;
    if (closing === "/") {
      const open: string | undefined = stack?.[0];
      stack = open !== undefined && open === name ? stack?.slice(1) : undefined;
    } else if (selfClosing !== "/" && stack !== undefined) {
      stack = [name as string, ...stack];
    }
  }
  return stack !== undefined && stack.length === 0;
}

describe("Scales.MusicXml.write", () => {
  describe("for the time signature", () => {
    it("writes 4/4 up to Level 4", () => {
      expect(
        Notation.musicXml(4, cMajor).includes(
          "<beats>4</beats><beat-type>4</beat-type>",
        ),
      ).toBe(true);
    });

    it("writes 2/2 from Level 5", () => {
      expect(
        Notation.musicXml(5, cMajor).includes(
          "<beats>2</beats><beat-type>2</beat-type>",
        ),
      ).toBe(true);
    });
  });

  describe("for the tempo", () => {
    it("marks the half-note beat of 2/2", () => {
      expect(
        written(2, 76, cMajor).includes(
          "<beat-unit>half</beat-unit><per-minute>76</per-minute>",
        ),
      ).toBe(true);
    });

    it("plays back 2/2 in quarter notes per minute", () => {
      expect(written(2, 76, cMajor).includes('<sound tempo="152"/>')).toBe(
        true,
      );
    });

    it("marks the quarter-note beat of 4/4", () => {
      expect(
        written(4, 66, cMajor).includes(
          "<beat-unit>quarter</beat-unit><per-minute>66</per-minute>",
        ),
      ).toBe(true);
    });
  });

  describe("for the key signature", () => {
    it("writes two sharps for D major", () => {
      expect(
        Notation.musicXml(
          2,
          rightHand(major, natural("D"), octaves(2)),
        ).includes("<key><fifths>2</fifths><mode>major</mode></key>"),
      ).toBe(true);
    });

    it("writes five sharps for G sharp minor", () => {
      expect(
        Notation.musicXml(
          6,
          together(
            { kind: "Scale", value: { kind: "Minor", value: "Harmonic" } },
            { letter: "G", alteration: 1 },
            octaves(4),
          ),
        ).includes("<key><fifths>5</fifths><mode>minor</mode></key>"),
      ).toBe(true);
    });

    it("writes one flat for D minor", () => {
      expect(
        Notation.musicXml(
          0,
          rightHand(
            { kind: "Scale", value: { kind: "Minor", value: "Natural" } },
            natural("D"),
            octaves(1),
          ),
        ).includes("<fifths>-1</fifths>"),
      ).toBe(true);
    });

    it("writes the key of a dominant seventh's key note", () => {
      expect(
        Notation.musicXml(
          6,
          together({ kind: "DominantSeventh" }, natural("D"), octaves(4)),
        ).includes("<key><fifths>2</fifths><mode>major</mode></key>"),
      ).toBe(true);
    });

    it("writes no key signature for a chromatic scale", () => {
      expect(
        Notation.musicXml(
          2,
          rightHand({ kind: "Chromatic" }, natural("D"), octaves(1)),
        ).includes("<key><fifths>0</fifths></key>"),
      ).toBe(true);
    });
  });

  describe("for the notes", () => {
    it("beams the eighth notes in fours", () => {
      expect(
        count('<beam number="1">begin</beam>', written(4, 66, cMajor)),
      ).toBe(4);
    });

    it("writes every note but the last as an eighth note", () => {
      expect(count("<type>eighth</type>", written(4, 66, cMajor))).toBe(14);
    });

    it("holds the last note of a two-octave scale to the next beat and fills the measure with a quarter rest", () => {
      expect(
        lastMeasure(
          written(4, 66, rightHand(major, natural("C"), octaves(2))),
        ).includes(
          "<type>quarter</type><staff>1</staff></note>\n      <note><rest/><duration>2</duration>",
        ),
      ).toBe(true);
    });

    it("holds the last note of a two-octave scale in 2/2 to the next half-note beat", () => {
      expect(
        lastMeasure(
          written(2, 76, rightHand(major, natural("C"), octaves(2))),
        ).includes("<duration>4</duration><voice>1</voice><type>half</type>"),
      ).toBe(true);
    });

    it("fills the last measure of a four-octave scale with a quarter rest and a half rest", () => {
      expect(
        count(
          "<rest/><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>\n      <note><rest/><duration>4</duration>",
          lastMeasure(
            written(4, 66, together(major, natural("C"), octaves(4))),
          ),
        ),
      ).toBe(1);
    });

    it("ends with a final barline", () => {
      expect(
        lastMeasure(written(4, 66, cMajor)).includes(
          "<bar-style>light-heavy</bar-style>",
        ),
      ).toBe(true);
    });

    it("writes no fingering", () => {
      expect(written(4, 66, cMajor).includes("<fingering>")).toBe(false);
    });
  });

  describe("for the staves", () => {
    it("writes one staff in the treble clef for the right hand", () => {
      expect(count("<clef ", written(4, 66, cMajor))).toBe(1);
    });

    it("writes the left hand alone in the bass clef", () => {
      expect(
        written(4, 66, {
          ...cMajor,
          hands: { kind: "OneHand", value: "LeftHand" },
        }).includes('<clef number="1"><sign>F</sign><line>4</line></clef>'),
      ).toBe(true);
    });

    it("writes a grand staff for hands together", () => {
      expect(
        written(4, 66, together(major, natural("C"), octaves(1))).includes(
          "<staves>2</staves>",
        ),
      ).toBe(true);
    });

    it("writes the left hand's notes on the lower staff when the hands play together", () => {
      expect(
        count(
          "<staff>2</staff>",
          written(4, 66, together(major, natural("C"), octaves(1))),
        ),
      ).toBe(15);
    });

    it("writes an 8va sign over the top of a four-octave scale", () => {
      expect(
        written(4, 66, together(major, natural("C"), octaves(4))).includes(
          'type="down" size="8"',
        ),
      ).toBe(true);
    });

    it("closes every octave sign it opens", () => {
      const xml = written(4, 66, together(major, natural("C"), octaves(4)));
      expect(
        count('type="down" size="8"', xml) +
          count('type="up" size="8"', xml) -
          count('type="stop"', xml),
      ).toBe(0);
    });
  });

  describe("for the fingering", () => {
    it("prints the right hand's first finger above the staff", () => {
      expect(
        Notation.musicXml(1, cMajor).includes(
          '<step>C</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>eighth</type><staff>1</staff><beam number="1">begin</beam><notations><technical><fingering placement="above">1</fingering></technical></notations>',
        ),
      ).toBe(true);
    });

    it("prints the fingers of a one-octave C major scale where the source would", () => {
      expect(count("<fingering ", Notation.musicXml(1, cMajor))).toBe(7);
    });

    it("prints the left hand's fingers below the lower staff", () => {
      expect(
        Notation.musicXml(
          1,
          together(major, natural("C"), octaves(1)),
        ).includes('<fingering placement="below">5</fingering>'),
      ).toBe(true);
    });
  });

  describe("for the document", () => {
    it("writes the title with its special characters escaped", () => {
      expect(
        written(4, 66, cMajor).includes(
          "<work-title>Scale &amp; arpeggio</work-title>",
        ),
      ).toBe(true);
    });

    it("writes well-formed XML for hands together", () => {
      expect(
        isWellFormed(
          Notation.musicXml(
            8,
            together(
              {
                kind: "Arpeggio",
                tonality: { kind: "Major" },
                inversion: "SecondInversion",
              },
              natural("C"),
              octaves(4),
            ),
          ),
        ),
      ).toBe(true);
    });

    it("writes well-formed XML for a scale in thirds", () => {
      expect(
        isWellFormed(
          Notation.musicXml(
            7,
            rightHand({ kind: "ScaleInThirds" }, natural("G"), octaves(2)),
          ),
        ),
      ).toBe(true);
    });
  });
});
