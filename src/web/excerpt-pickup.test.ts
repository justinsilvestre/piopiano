// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { filledLength } from "./excerpt-pickup";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

describe("filledLength", () => {
  it("adds up the durations of successive notes", () => {
    const notes =
      "<note><duration>2</duration></note><note><duration>1</duration></note>";
    expect(filledLength(measure(notes))).toBe(3);
  });

  it("takes the longest of the voices interleaved with backups", () => {
    const voices =
      "<note><duration>2</duration></note><backup><duration>2</duration></backup><note><duration>3</duration></note>";
    expect(filledLength(measure(voices))).toBe(3);
  });

  it("does not count chord tones or grace notes", () => {
    const notes =
      "<note><grace/></note><note><duration>2</duration></note><note><chord/><duration>2</duration></note>";
    expect(filledLength(measure(notes))).toBe(2);
  });
});
