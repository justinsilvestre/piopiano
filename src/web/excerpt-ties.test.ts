// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cutTiesAtEdges } from "#web/excerpt-ties.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

const c4 = "<pitch><step>C</step><octave>4</octave></pitch>";
const tieEnd = `<note>${c4}<tie type="stop"/><notations><tied type="stop"/></notations></note>`;
const tiedWithin = `<note>${c4}<tie type="start"/><notations><tied type="start"/></notations></note>${tieEnd}`;

describe("cutTiesAtEdges", () => {
  it("keeps a tie that starts and ends within the first measure", () => {
    const first = measure(tiedWithin);
    cutTiesAtEdges(first, measure(""));
    expect(first.querySelectorAll("tie, tied").length).toBe(4);
  });

  it("keeps a tie that starts and ends within the last measure", () => {
    const last = measure(tiedWithin);
    cutTiesAtEdges(measure(""), last);
    expect(last.querySelectorAll("tie, tied").length).toBe(4);
  });

  it("removes the emptied notations of a tie's cut end", () => {
    const first = measure(tieEnd);
    cutTiesAtEdges(first, measure(""));
    expect(first.querySelector("notations")).toBeNull();
  });
});
