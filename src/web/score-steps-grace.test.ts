// @vitest-environment jsdom
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { extractSteps } from "#web/score-steps.ts";

/**
 * Two measures of 2/4. In measure 1, the right hand plays a quarter G4, then a slashed grace B4 before an eighth A4,
 * then an eighth G4 followed by a grace D5 at the end of the measure.
 * The left hand plays a half-note chord of F♯3 and C4 led into by a grace E3.
 * In measure 2, the right hand plays a half-note C5 and the left hand a half-note G3 led into by two grace notes, A3 and B3.
 */
const PIECE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><key><fifths>1</fifths></key>
        <time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef></attributes>
      ${note("G", 4, 2, "quarter")}
      ${grace("B", 4)}
      ${note("A", 4, 1, "eighth")}
      ${note("G", 4, 1, "eighth")}
      ${grace("D", 5)}
      <backup><duration>4</duration></backup>
      ${grace("E", 3, 2)}
      ${note("F", 3, 4, "half", 2, 1)}
      <note><chord/><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>2</voice><type>half</type><staff>2</staff></note>
    </measure>
    <measure number="2">
      ${note("C", 5, 4, "half")}
      <backup><duration>4</duration></backup>
      ${grace("A", 3, 2)}
      ${grace("B", 3, 2)}
      ${note("G", 3, 4, "half", 2)}
    </measure>
  </part>
</score-partwise>`;

function note(
  step: string,
  octave: number,
  duration: number,
  type: string,
  staff = 1,
  alter = 0,
): string {
  return `<note><pitch><step>${step}</step><alter>${alter}</alter><octave>${octave}</octave></pitch>
    <duration>${duration}</duration><voice>${staff}</voice><type>${type}</type><staff>${staff}</staff></note>`;
}

function grace(step: string, octave: number, staff = 1): string {
  return `<note><grace slash="yes"/><pitch><step>${step}</step><octave>${octave}</octave></pitch>
    <voice>${staff}</voice><type>eighth</type><staff>${staff}</staff></note>`;
}

async function stepsOf(xml: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractSteps(osmd);
}

async function graceMidisOf(stepIndex: number, midi: number) {
  const steps = await stepsOf(PIECE);
  return steps[stepIndex]?.notes.find((each) => each.midi === midi)?.graceMidis;
}

describe("extractSteps for grace notes", () => {
  it("gives grace notes no steps of their own", async () => {
    const steps = await stepsOf(PIECE);
    expect(steps.map((step) => step.notes.map((each) => each.midi))).toEqual([
      [67, 54, 60],
      [69],
      [67],
      [72, 55],
    ]);
  });

  it("gives a note the key of the grace note before it", async () => {
    expect(await graceMidisOf(1, 69)).toEqual([71]);
  });

  it("gives a left-hand chord the key of the grace note before it", async () => {
    expect(await graceMidisOf(0, 54)).toEqual([52]);
  });

  it("gives a note the keys of several grace notes before it", async () => {
    expect(await graceMidisOf(3, 55)).toEqual([57, 59]);
  });

  it("gives a plain note no grace keys", async () => {
    expect(await graceMidisOf(0, 67)).toEqual([]);
  });

  it("gives the grace note at the end of a measure to the note before it", async () => {
    expect(await graceMidisOf(2, 67)).toEqual([74]);
  });

  it("gives no grace keys to the note after a grace note at the end of a measure", async () => {
    expect(await graceMidisOf(3, 72)).toEqual([]);
  });
});
