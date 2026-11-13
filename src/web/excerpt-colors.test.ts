// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeColors } from "#web/excerpt-colors.ts";

function measureOf(body: string): Element {
  const doc = new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  );
  return doc.documentElement;
}

describe("removeColors", () => {
  it("removes a note's color", () => {
    const measure = measureOf(
      '<note color="#0000FF"><pitch><step>C</step><octave>4</octave></pitch></note>',
    );
    removeColors([measure]);
    expect(measure.querySelector("note")?.hasAttribute("color")).toBe(false);
  });

  it("removes a notehead's color", () => {
    const measure = measureOf(
      '<note><pitch><step>C</step><octave>4</octave></pitch><notehead color="#FF0000">normal</notehead></note>',
    );
    removeColors([measure]);
    expect(measure.querySelector("notehead")?.hasAttribute("color")).toBe(
      false,
    );
  });

  it("hides a white rest, which the score's editor meant to be invisible", () => {
    const measure = measureOf(
      '<note color="#FFFFFF"><rest/><duration>1</duration></note>',
    );
    removeColors([measure]);
    expect(measure.querySelector("note")?.getAttribute("print-object")).toBe(
      "no",
    );
  });

  it("leaves a rest of another color visible", () => {
    const measure = measureOf(
      '<note color="#AA0000"><rest/><duration>1</duration></note>',
    );
    removeColors([measure]);
    expect(measure.querySelector("note")?.hasAttribute("print-object")).toBe(
      false,
    );
  });
});
