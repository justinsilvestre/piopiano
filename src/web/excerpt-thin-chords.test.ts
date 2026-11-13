// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { thinChords } from "#web/excerpt-thin-chords.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

function chordNote(step: string, isChordTone: boolean): string {
  const chord = isChordTone ? "<chord/>" : "";
  return `<note>${chord}<pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration></note>`;
}

describe("thinChords", () => {
  describe("when the chord's first written note is an inner one", () => {
    const written =
      chordNote("E", false) + chordNote("C", true) + chordNote("G", true);

    it("keeps the outer notes", () => {
      const element = measure(written);
      thinChords([element]);
      expect(
        [...element.querySelectorAll("step")].map((step) => step.textContent),
      ).toEqual(["C", "G"]);
    });

    it("makes the first remaining note start the chord", () => {
      const element = measure(written);
      thinChords([element]);
      expect(element.querySelector("note > chord")?.parentElement).toBe(
        element.querySelectorAll("note")[1],
      );
    });
  });

  it("leaves two-note chords alone", () => {
    const element = measure(chordNote("C", false) + chordNote("E", true));
    thinChords([element]);
    expect(element.querySelectorAll("note").length).toBe(2);
  });
});
