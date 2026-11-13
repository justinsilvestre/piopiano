// @vitest-environment jsdom
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { barlineOf, extractMeasures } from "#web/score-measures.ts";

/** Builds a measure of one whole-note C4, with the given marks on its left and right barlines. */
function measureXml(number: number, left = "", right = "") {
  const barline = (location: string, marks: string) =>
    marks ? `<barline location="${location}">${marks}</barline>` : "";
  return `<measure number="${number}">${barline("left", left)}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>${barline("right", right)}</measure>`;
}

/** Builds a piece in 4/4 from a plain first measure followed by the given measures. */
function pieceOf(measures: string[]) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef></attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>
    </measure>
    ${measures.join("\n    ")}
  </part>
</score-partwise>`;
}

const firstEndingClosedByRepeat = `<bar-style>light-heavy</bar-style><ending number="1" type="stop"/><repeat direction="backward"/>`;

/** Measures 2 and 3 form a first ending, closed by an end-repeat sign, and measure 4 is a second ending. */
const CLOSED_ENDINGS = pieceOf([
  measureXml(2, '<ending number="1" type="start"/>'),
  measureXml(3, "", firstEndingClosedByRepeat),
  measureXml(
    4,
    '<ending number="2" type="start"/>',
    '<ending number="2" type="discontinue"/>',
  ),
  measureXml(5),
]);

/** Measure 2 is a first ending, and measure 3 a second ending that the score never closes before a start-repeat sign. */
const UNCLOSED_ENDING = pieceOf([
  measureXml(2, '<ending number="1" type="start"/>', firstEndingClosedByRepeat),
  measureXml(3, '<ending number="2" type="start"/>'),
  measureXml(4, '<repeat direction="forward"/>'),
  measureXml(5),
]);

async function measuresOf(xml: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractMeasures(osmd.Sheet, 0);
}

describe("extractMeasures", () => {
  it("gives each measure the number of the ending it lies in", async () => {
    const measures = await measuresOf(CLOSED_ENDINGS);
    expect(measures.map((measure) => measure.ending)).toEqual([
      undefined,
      1,
      1,
      2,
      undefined,
    ]);
  });

  it("ends an ending that the score never closes after its first measure", async () => {
    const measures = await measuresOf(UNCLOSED_ENDING);
    expect(measures.map((measure) => measure.ending)).toEqual([
      undefined,
      1,
      2,
      undefined,
      undefined,
    ]);
  });
});

describe("barlineOf", () => {
  it("reads two thin lines as a double bar", () => {
    expect(barlineOf("light-light")).toBe("Double");
  });

  it("reads a thin and a thick line as a final bar", () => {
    expect(barlineOf("light-heavy")).toBe("Final");
  });

  it("reads a regular barline as a single bar", () => {
    expect(barlineOf("regular")).toBe("Single");
  });

  it("reads a missing style as a single bar", () => {
    expect(barlineOf(undefined)).toBe("Single");
  });
});
