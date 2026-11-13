// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { extractSteps } from "#web/score-steps.ts";

/**
 * A short piano piece in 3/4 with twelve divisions to the quarter note. It holds, in order:
 * a dotted C-sharp with staccato and fermata over a quarter rest, a grace note before an eighth D,
 * a B-flat with a trill and accent, a triplet over a whole-measure rest followed by a half rest,
 * and a tenuto G over a bass that changes to the treble clef in the middle of the measure.
 */
const PIECE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>12</divisions><key><fifths>0</fifths></key>
        <time><beats>3</beats><beat-type>4</beat-type></time><staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      ${note("C", 1, 5, 18, "quarter", { dot: true, notations: "<articulations><staccato/></articulations><fermata/>" })}
      <note><grace/><pitch><step>E</step><octave>5</octave></pitch><voice>1</voice><type>16th</type><staff>1</staff></note>
      ${note("D", 0, 5, 6, "eighth")}
      ${note("B", -1, 4, 12, "quarter", { notations: "<ornaments><trill-mark/></ornaments><articulations><accent/></articulations>" })}
      <backup><duration>36</duration></backup>
      <note><rest/><duration>12</duration><voice>5</voice><type>quarter</type><staff>2</staff></note>
      ${note("C", 0, 3, 24, "half", { voice: 5, staff: 2 })}
    </measure>
    <measure number="2">
      ${triplet("C", "start")}${triplet("D")}${triplet("E", "stop")}
      <note><rest/><duration>24</duration><voice>1</voice><type>half</type><staff>1</staff></note>
      <backup><duration>36</duration></backup>
      <note><rest measure="yes"/><duration>36</duration><voice>5</voice><staff>2</staff></note>
    </measure>
    <measure number="3">
      ${note("G", 0, 4, 36, "half", { dot: true, notations: "<articulations><tenuto/></articulations>" })}
      <backup><duration>36</duration></backup>
      ${note("C", 0, 3, 12, "quarter", { voice: 5, staff: 2 })}
      <attributes><clef number="2"><sign>G</sign><line>2</line></clef></attributes>
      ${note("C", 0, 4, 24, "half", { voice: 5, staff: 2 })}
    </measure>
  </part>
</score-partwise>`;

function note(
  step: string,
  alter: number,
  octave: number,
  duration: number,
  type: string,
  options: {
    dot?: boolean;
    notations?: string;
    voice?: number;
    staff?: number;
  } = {},
): string {
  const { dot = false, notations, voice = 1, staff = 1 } = options;
  const accidental = alter === 0 ? "" : `<alter>${alter}</alter>`;
  return `<note><pitch><step>${step}</step>${accidental}<octave>${octave}</octave></pitch>
    <duration>${duration}</duration><voice>${voice}</voice><type>${type}</type>${dot ? "<dot/>" : ""}
    <staff>${staff}</staff>${notations ? `<notations>${notations}</notations>` : ""}</note>`;
}

function triplet(step: string, bracket?: "start" | "stop"): string {
  const notations = bracket
    ? `<notations><tuplet type="${bracket}"/></notations>`
    : "";
  return `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice>
    <type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>
    <staff>1</staff>${notations}</note>`;
}

async function stepsOf(xml: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractSteps(osmd);
}

async function noteAt(stepIndex: number, midi: number) {
  const steps = await stepsOf(PIECE);
  return steps[stepIndex]?.notes.find((each) => each.midi === midi);
}

describe("extractSteps", () => {
  it("finds a step wherever a note begins", async () => {
    const steps = await stepsOf(PIECE);
    expect(
      steps.map((step) =>
        step.notes.map((each) => `${each.hand} ${each.midi}`),
      ),
    ).toEqual([
      ["RightHand 73"],
      ["LeftHand 48"],
      ["RightHand 74"],
      ["RightHand 70"],
      ["RightHand 72"],
      ["RightHand 74"],
      ["RightHand 76"],
      [],
      ["RightHand 67", "LeftHand 48"],
      ["LeftHand 60"],
    ]);
  });

  it("gives each step its time signature", async () => {
    const steps = await stepsOf(PIECE);
    expect(steps[0]?.timeSignature).toEqual({ beats: 3, beatType: 4 });
  });

  describe("for notes", () => {
    it("spells a sharp from the written pitch", async () => {
      expect((await noteAt(0, 73))?.spelling).toEqual({
        letter: "C",
        alter: 1,
      });
    });

    it("spells a flat from the written pitch", async () => {
      expect((await noteAt(3, 70))?.spelling).toEqual({
        letter: "B",
        alter: -1,
      });
    });

    it("reads the voice", async () => {
      expect((await noteAt(1, 48))?.voice).toBe(5);
    });

    it("reads the notated value and dots", async () => {
      const found = await noteAt(0, 73);
      expect([found?.value, found?.dots]).toEqual(["Quarter", 1]);
    });

    it("keeps the length of a dotted note", async () => {
      expect((await noteAt(0, 73))?.durationWholeNotes).toBe(0.375);
    });

    it("reads the tuplet a note belongs to", async () => {
      expect((await noteAt(4, 72))?.tuplet).toBe(3);
    });

    it("leaves the tuplet empty outside a tuplet", async () => {
      expect((await noteAt(0, 73))?.tuplet).toBeUndefined();
    });

    it("reads staccato and fermata", async () => {
      expect((await noteAt(0, 73))?.articulations).toEqual([
        "Staccato",
        "Fermata",
      ]);
    });

    it("reads tenuto", async () => {
      expect((await noteAt(8, 67))?.articulations).toEqual(["Tenuto"]);
    });

    it("reads a trill", async () => {
      expect((await noteAt(3, 70))?.ornament).toBe("Trill");
    });

    it("marks a note preceded by grace notes", async () => {
      expect((await noteAt(2, 74))?.ornament).toBe("GraceNotes");
    });

    it("leaves the ornament empty on a plain note", async () => {
      expect((await noteAt(0, 73))?.ornament).toBeUndefined();
    });
  });

  describe("for clefs", () => {
    it("reads the clefs at the start", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps[0]?.clefs).toEqual({ upper: "Treble", lower: "Bass" });
    });

    it("keeps a clef before a change within the measure", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps[8]?.clefs.lower).toBe("Bass");
    });

    it("follows a clef change within a measure", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps[9]?.clefs.lower).toBe("Treble");
    });

    it("reads an upper staff that starts in bass clef", async () => {
      const lowUpper = PIECE.replace(
        '<clef number="1"><sign>G</sign><line>2</line></clef>',
        '<clef number="1"><sign>F</sign><line>4</line></clef>',
      );
      const steps = await stepsOf(lowUpper);
      expect(steps[0]?.clefs.upper).toBe("Bass");
    });

    it("follows a clef change at the start of a measure", async () => {
      const changed = PIECE.replace(
        '<measure number="2">',
        '<measure number="2"><attributes><clef number="1"><sign>F</sign><line>4</line></clef></attributes>',
      );
      const steps = await stepsOf(changed);
      const second = steps.find((step) => step.measureIndex === 1);
      expect(second?.clefs.upper).toBe("Bass");
    });

    it("takes a staff with no clef stated to be in treble clef, as it is drawn", async () => {
      const unstated = PIECE.replace(
        '<clef number="2"><sign>F</sign><line>4</line></clef>',
        "",
      );
      const steps = await stepsOf(unstated);
      expect(steps[0]?.clefs.lower).toBe("Treble");
    });
  });

  describe("for rests", () => {
    it("records a rest in the hand that rests", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps[0]?.rests).toEqual([
        {
          hand: "LeftHand",
          durationWholeNotes: 0.25,
          value: "Quarter",
          dots: 0,
          wholeMeasure: false,
        },
      ]);
    });

    it("marks a whole-measure rest", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps[4]?.rests.map((rest) => rest.wholeMeasure)).toEqual([true]);
    });

    it("records a rest that begins without any note", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps[7]?.rests.map((rest) => rest.value)).toEqual(["Half"]);
    });
  });

  describe("for a fixture score", () => {
    it("keeps its notes", async () => {
      const xml = readFileSync("e2e/fixtures/little-study.musicxml", "utf8");
      const steps = await stepsOf(xml);
      expect(steps[0]?.notes.map((each) => each.midi)).toEqual([60, 48]);
    });
  });
});
