// @vitest-environment jsdom
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import type { PianoParts } from "#web/piano-staves.ts";
import { extractSteps } from "#web/score-steps.ts";

const ATTRIBUTES = `<divisions>1</divisions><key><fifths>0</fifths></key><time><beats>2</beats><beat-type>4</beat-type></time>`;
const TWO_STAVES = `<attributes>${ATTRIBUTES}<staves>2</staves>
  <clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`;
const ONE_STAFF = `<attributes>${ATTRIBUTES}<clef><sign>G</sign><line>2</line></clef></attributes>`;

/**
 * One measure of 2/4 for a piano written as two parts of two staves each, one part for each hand.
 * The right hand's part has E5 then, on its lower staff, G4. The left hand's part has, on its upper staff, C4 then, on its lower staff, C3.
 */
const PART_FOR_EACH_HAND = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list>
    <score-part id="P1"><part-name>Keyboard Right</part-name></score-part>
    <score-part id="P2"><part-name>Keyboard Left</part-name></score-part>
  </part-list>
  <part id="P1"><measure number="1">${TWO_STAVES}
    ${quarter("E", 5, 1, 1)}${quarter("G", 4, 5, 2)}
  </measure></part>
  <part id="P2"><measure number="1">${TWO_STAVES}
    ${quarter("C", 4, 1, 1)}${quarter("C", 3, 5, 2)}
  </measure></part>
</score-partwise>`;

/** One measure of 2/4 for piano four hands, in four single-staff parts that each hold one half note in voice 1: G5, E4, C4, and C3. */
const FOUR_HANDS = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list>${[1, 2, 3, 4].map((part) => `<score-part id="P${part}"><part-name/></score-part>`).join("")}</part-list>
  ${[half("G", 5), half("E", 4), half("C", 4), half("C", 3)]
    .map(
      (note, index) =>
        `<part id="P${index + 1}"><measure number="1">${ONE_STAFF}${note}</measure></part>`,
    )
    .join("")}
</score-partwise>`;

function quarter(step: string, octave: number, voice: number, staff: number) {
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>1</duration>
    <voice>${voice}</voice><type>quarter</type><staff>${staff}</staff></note>`;
}

function half(step: string, octave: number) {
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>2</duration>
    <voice>1</voice><type>half</type></note>`;
}

async function notesOf(xml: string, parts?: PianoParts) {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractSteps(osmd, parts).flatMap((step) => step.notes);
}

const handsAndPitches = (notes: Awaited<ReturnType<typeof notesOf>>) =>
  notes.map((note) => `${note.hand} ${note.midi}`);

describe("extractSteps for a score in several parts", () => {
  describe("read for its piano alone", () => {
    it("keeps the notes of the first part only", async () => {
      expect(handsAndPitches(await notesOf(PART_FOR_EACH_HAND))).toEqual([
        "RightHand 76",
        "LeftHand 67",
      ]);
    });
  });

  describe("read with every part as the piano's", () => {
    it("gives each hand all the notes of the part written for it", async () => {
      expect(
        handsAndPitches(await notesOf(PART_FOR_EACH_HAND, "EveryPart")),
      ).toEqual(["RightHand 76", "LeftHand 60", "RightHand 67", "LeftHand 48"]);
    });

    it("gives the upper two of four parts to the right hand and the lower two to the left", async () => {
      expect(handsAndPitches(await notesOf(FOUR_HANDS, "EveryPart"))).toEqual([
        "RightHand 79",
        "RightHand 64",
        "LeftHand 60",
        "LeftHand 48",
      ]);
    });

    it("numbers the voices of a hand's second part after those of its first", async () => {
      const notes = await notesOf(FOUR_HANDS, "EveryPart");
      expect(notes.map((note) => note.voice)).toEqual([1, 2, 1, 2]);
    });
  });
});
