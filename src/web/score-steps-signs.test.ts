// @vitest-environment jsdom
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { extractSteps } from "#web/score-steps.ts";

/**
 * Two measures of 4/4 in the right hand. Measure 1 has C5 and D5 quarter notes under an 8va sign,
 * then a half-note chord of C4 and E4 marked to be spread. Measure 2 has a whole-note C4.
 */
const PIECE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef></attributes>
      <direction placement="above"><direction-type><octave-shift type="down" size="8" number="1"/></direction-type><staff>1</staff></direction>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <direction placement="above"><direction-type><octave-shift type="stop" size="8" number="1"/></direction-type><staff>1</staff></direction>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type><staff>1</staff>
        <notations><arpeggiate/></notations></note>
      <note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type><staff>1</staff>
        <notations><arpeggiate/></notations></note>
    </measure>
    <measure number="2">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type><staff>1</staff></note>
    </measure>
  </part>
</score-partwise>`;

async function stepsOf(xml: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractSteps(osmd);
}

describe("extractSteps for octave signs and spread chords", () => {
  it("reads the octave shift under an 8va sign", async () => {
    const steps = await stepsOf(PIECE);
    expect(steps.map((step) => step.notes[0]?.octaveShift)).toEqual([
      1, 1, 0, 0,
    ]);
  });

  it("marks the notes of a chord with an arpeggio sign as spread", async () => {
    const steps = await stepsOf(PIECE);
    expect(steps.map((step) => step.notes.map((n) => n.isSpread))).toEqual([
      [false],
      [false],
      [true, true],
      [false],
    ]);
  });
});
