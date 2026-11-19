// @vitest-environment jsdom
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { extractSteps } from "#web/score-steps.ts";

const REPEAT_BACK = `<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>`;

/** A right-hand part in 2/4 with one division to the quarter note, built from the given measures. */
function piece(measures: readonly string[]): string {
  const attributes = `<attributes><divisions>1</divisions><key><fifths>0</fifths></key>
    <time><beats>2</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>`;
  const body = measures
    .map((content, position) => {
      const extra = position === 0 ? attributes : "";
      return `<measure number="${position + 1}">${extra}${content}</measure>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">${body}</part>
</score-partwise>`;
}

function note(step: string, beats: number): string {
  const type = beats === 2 ? "half" : "quarter";
  return `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${beats}</duration><voice>1</voice><type>${type}</type></note>`;
}

async function performedAts(xml: string): Promise<number[]> {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractSteps(osmd).map((step) => step.performedAt);
}

describe("extractSteps", () => {
  describe("when a repeat sign sends the music back", () => {
    it("places each step by where it comes in the performance", async () => {
      expect(
        await performedAts(
          piece([
            note("C", 2),
            `${note("D", 1)}${note("E", 1)}${REPEAT_BACK}`,
            note("F", 2),
          ]),
        ),
      ).toEqual([0, 0.5, 0.75, 1, 1.5, 1.75, 2]);
    });
  });

  describe("when the piece opens with a pickup", () => {
    it("counts the pickup at its own length", async () => {
      expect(
        await performedAts(
          piece([note("G", 1), note("C", 2), note("D", 2)]).replace(
            '<measure number="1">',
            '<measure number="0" implicit="yes">',
          ),
        ),
      ).toEqual([0, 0.25, 0.75]);
    });
  });
});
