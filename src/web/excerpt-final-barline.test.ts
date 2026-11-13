// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { endWithFinalBarline } from "#web/excerpt-final-barline.ts";

/** Parses measure bodies into the measures of one part, ends them with a final barline, and lists each measure's bar styles. */
function barStyles(...bodies: string[]): string[][] {
  const part = new DOMParser().parseFromString(
    `<part>${bodies.map((body) => `<measure>${body}</measure>`).join("")}</part>`,
    "application/xml",
  ).documentElement;
  const measures = [...part.querySelectorAll("measure")];
  endWithFinalBarline(measures);
  return measures.map((measure) =>
    [...measure.querySelectorAll("barline > bar-style")].map(
      (style) => style.textContent ?? "",
    ),
  );
}

const note = "<note><duration>1</duration></note>";

function barline(location: string, style: string): string {
  return `<barline location="${location}"><bar-style>${style}</bar-style></barline>`;
}

describe("endWithFinalBarline", () => {
  it("adds a final barline to the last measure", () => {
    expect(barStyles(note, note)).toEqual([[], ["light-heavy"]]);
  });

  it("replaces the last measure's right barline", () => {
    const last = note + barline("right", "light-light");
    expect(barStyles(note, last)).toEqual([[], ["light-heavy"]]);
  });

  it("keeps the last measure's left barline", () => {
    const last = barline("left", "heavy-light") + note;
    expect(barStyles(last)).toEqual([["heavy-light", "light-heavy"]]);
  });
});
