// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { midiOf, readPitch, writePitch } from "#web/excerpt-pitch.ts";

function note(body: string): Element {
  return new DOMParser().parseFromString(
    `<note>${body}</note>`,
    "application/xml",
  ).documentElement;
}

describe("midiOf", () => {
  it("places middle C at 60", () => {
    expect(midiOf({ step: "C", alter: 0, octave: 4 })).toBe(60);
  });

  it("counts a flat below its letter", () => {
    expect(midiOf({ step: "C", alter: -1, octave: 4 })).toBe(59);
  });
});

describe("readPitch", () => {
  it("reads a missing alter as natural", () => {
    expect(
      readPitch(note("<pitch><step>G</step><octave>3</octave></pitch>")),
    ).toEqual({ step: "G", alter: 0, octave: 3 });
  });

  it("reads a rest as no pitch", () => {
    expect(readPitch(note("<rest/>"))).toBeNull();
  });
});

describe("writePitch", () => {
  it("leaves out the alter of a natural", () => {
    const element = note(
      "<pitch><step>F</step><alter>1</alter><octave>4</octave></pitch>",
    );
    writePitch(element, { step: "G", alter: 0, octave: 4 });
    expect(element.querySelector("alter")).toBeNull();
  });
});
