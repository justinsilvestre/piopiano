// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeRedundantAccidentals } from "#web/excerpt-accidentals.ts";

const inC = "<attributes><key><fifths>0</fifths></key></attributes>";
const inF = "<attributes><key><fifths>-1</fifths></key></attributes>";

/** Parses measure bodies into the measures of one part, removes redundant accidentals, and lists those left. */
function accidentalsLeft(...bodies: string[]): string[] {
  const part = new DOMParser().parseFromString(
    `<part>${bodies.map((body) => `<measure>${body}</measure>`).join("")}</part>`,
    "application/xml",
  ).documentElement;
  removeRedundantAccidentals([...part.querySelectorAll("measure")]);
  return [...part.querySelectorAll("accidental")].map(
    (accidental) => accidental.textContent ?? "",
  );
}

/** A quarter note such as "F", "F#", or "Bb" in octave 4, with a printed accidental when one is given. */
function note(name: string, accidental?: string): string {
  const alter = name.endsWith("#") ? 1 : name.endsWith("b") ? -1 : 0;
  const alterTag = alter === 0 ? "" : `<alter>${alter}</alter>`;
  const shown = accidental ? `<accidental>${accidental}</accidental>` : "";
  return `<note><pitch><step>${name.charAt(0)}</step>${alterTag}<octave>4</octave></pitch><duration>1</duration>${shown}</note>`;
}

describe("removeRedundantAccidentals", () => {
  it("removes a natural that the key signature already implies", () => {
    expect(accidentalsLeft(inC + note("F", "natural"))).toEqual([]);
  });

  it("removes a flat that the key signature already implies", () => {
    expect(accidentalsLeft(inF + note("Bb", "flat"))).toEqual([]);
  });

  it("keeps an accidental that changes the note", () => {
    expect(accidentalsLeft(inC + note("F#", "sharp"))).toEqual(["sharp"]);
  });

  it("keeps a natural that cancels a sharp earlier in the measure", () => {
    const measure = inC + note("F#", "sharp") + note("F", "natural");
    expect(accidentalsLeft(measure)).toEqual(["sharp", "natural"]);
  });

  it("keeps a natural that cancels a sharp in the measure before", () => {
    const measures = [inC + note("F#", "sharp"), note("F", "natural")];
    expect(accidentalsLeft(...measures)).toEqual(["sharp", "natural"]);
  });

  it("removes a repeated sharp later in the same measure", () => {
    const measure = inC + note("F#", "sharp") + note("F#", "sharp");
    expect(accidentalsLeft(measure)).toEqual(["sharp"]);
  });

  it("keeps the key signature in effect from an earlier measure", () => {
    const measures = [inF + note("C"), note("Bb", "flat")];
    expect(accidentalsLeft(...measures)).toEqual([]);
  });
});
