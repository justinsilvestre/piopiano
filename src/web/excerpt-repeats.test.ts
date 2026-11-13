// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeRepeats } from "#web/excerpt-repeats.ts";

function cleaned(body: string): Element {
  const measure = new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
  removeRepeats([measure]);
  return measure;
}

describe("removeRepeats", () => {
  it("removes a forward repeat barline", () => {
    const body =
      '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline><note/>';
    expect(cleaned(body).querySelector("barline")).toBeNull();
  });

  it("removes a backward repeat barline", () => {
    const body =
      '<note/><barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
    expect(cleaned(body).querySelector("barline")).toBeNull();
  });

  it("keeps a fermata written on a repeat barline", () => {
    const body =
      '<note/><barline location="right"><bar-style>light-heavy</bar-style><fermata/><repeat direction="backward"/></barline>';
    expect(cleaned(body).querySelector("barline > fermata")).not.toBeNull();
  });

  it("draws a repeat barline that keeps a fermata as an ordinary one", () => {
    const body =
      '<note/><barline location="right"><bar-style>light-heavy</bar-style><fermata/><repeat direction="backward"/></barline>';
    expect(cleaned(body).querySelector("bar-style")).toBeNull();
  });

  it("keeps a final barline without a repeat", () => {
    const body =
      '<note/><barline location="right"><bar-style>light-heavy</bar-style></barline>';
    expect(cleaned(body).querySelector("bar-style")?.textContent).toBe(
      "light-heavy",
    );
  });
});
