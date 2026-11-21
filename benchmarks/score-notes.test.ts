import { describe, expect, it } from "vitest";
import type { Step } from "#state/score/step.ts";
import {
  extractedNotesOf,
  noteDifferencesOf,
  writtenNotesOf,
} from "./score-notes.ts";

const pitched = (step: string, octave: number, inside = "") =>
  `<note default-x="12"><pitch><step>${step}</step><octave>${octave}</octave></pitch>${inside}<duration>1</duration></note>`;

const struckOnly = (struck: number[]) => ({ struck, tied: [] });

const scoreOf = (...parts: string[][]) =>
  `<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  ${parts.map((measures) => `<part id="P1">${measures.map((notes, index) => `<measure number="${index + 1}">${notes}</measure>`).join("")}</part>`).join("")}
  </score-partwise>`;

describe("writtenNotesOf", () => {
  it("lists the pitches of each measure in rising order", () => {
    expect(
      writtenNotesOf(
        scoreOf([pitched("E", 4) + pitched("C", 4), pitched("G", 4)]),
      ),
    ).toEqual([[60, 64], [67]].map(struckOnly));
  });

  it("puts the notes of every part in the measure at the same position", () => {
    expect(
      writtenNotesOf(scoreOf([pitched("E", 4)], [pitched("C", 3)])),
    ).toEqual([struckOnly([48, 64])]);
  });

  it("reads a pitch's alteration", () => {
    expect(
      writtenNotesOf(
        scoreOf([
          "<note><pitch><step>B</step><alter>-1</alter><octave>3</octave></pitch></note>",
        ]),
      ),
    ).toEqual([struckOnly([58])]);
  });

  it("leaves out rests", () => {
    expect(
      writtenNotesOf(scoreOf(["<note><rest/><duration>4</duration></note>"])),
    ).toEqual([struckOnly([])]);
  });

  it("leaves out grace notes", () => {
    expect(
      writtenNotesOf(scoreOf([pitched("D", 5, "<grace/>") + pitched("C", 5)])),
    ).toEqual([struckOnly([72])]);
  });

  it("keeps apart a note that continues a tie", () => {
    expect(
      writtenNotesOf(
        scoreOf([
          pitched("C", 5, '<tie type="start"/>'),
          pitched("C", 5, '<tie type="stop"/><tie type="start"/>'),
        ]),
      ),
    ).toEqual([struckOnly([72]), { struck: [], tied: [72] }]);
  });

  it("counts a measure written without content as empty", () => {
    expect(
      writtenNotesOf(
        '<score-partwise><part id="P1"><measure number="1"/></part></score-partwise>',
      ),
    ).toEqual([struckOnly([])]);
  });
});

const stepOf = (measureIndex: number, ...notes: object[]) =>
  ({ measureIndex, notes }) as unknown as Step;
const struck = (midi: number) => ({ midi, tiedFromPrevious: false });

describe("extractedNotesOf", () => {
  it("lists the pitches struck in each measure in rising order", () => {
    expect(
      extractedNotesOf(
        [stepOf(0, struck(64), struck(60)), stepOf(1, struck(67))],
        2,
      ),
    ).toEqual([[60, 64], [67]]);
  });

  it("leaves out a note tied from the one before", () => {
    expect(
      extractedNotesOf(
        [
          stepOf(0, struck(60)),
          stepOf(1, { midi: 60, tiedFromPrevious: true }),
        ],
        2,
      ),
    ).toEqual([[60], []]);
  });

  it("counts a repeated measure once", () => {
    expect(
      extractedNotesOf(
        [stepOf(0, struck(60)), stepOf(1, struck(62)), stepOf(0, struck(60))],
        2,
      ),
    ).toEqual([[60], [62]]);
  });

  it("gives a measure without steps no notes", () => {
    expect(extractedNotesOf([stepOf(0, struck(60))], 2)).toEqual([[60], []]);
  });
});

describe("noteDifferencesOf", () => {
  it("finds no difference between equal notes", () => {
    expect(noteDifferencesOf([struckOnly([60, 64])], [[60, 64]])).toEqual([]);
  });

  it("names the written notes that were not extracted", () => {
    expect(noteDifferencesOf([struckOnly([48, 60, 64])], [[60, 64]])).toEqual([
      { measureIndex: 0, missing: [48], restruck: [], added: [] },
    ]);
  });

  it("names the extracted notes that are not written", () => {
    expect(
      noteDifferencesOf([[60], [62]].map(struckOnly), [[60], [62, 62]]),
    ).toEqual([{ measureIndex: 1, missing: [], restruck: [], added: [62] }]);
  });

  it("names the extracted notes that the score ties to an earlier note", () => {
    expect(
      noteDifferencesOf([{ struck: [64], tied: [60] }], [[60, 60, 64]]),
    ).toEqual([{ measureIndex: 0, missing: [], restruck: [60], added: [60] }]);
  });

  it("counts a measure that only one of them has", () => {
    expect(noteDifferencesOf([[60], [62]].map(struckOnly), [[60]])).toEqual([
      { measureIndex: 1, missing: [62], restruck: [], added: [] },
    ]);
  });
});
