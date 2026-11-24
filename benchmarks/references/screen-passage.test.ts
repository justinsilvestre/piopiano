import { describe, expect, it } from "vitest";
import {
  passageNameOf,
  screenAddressOf,
  screenLinkOf,
  screenSuffixOf,
} from "./screen-passage.ts";

describe("passageNameOf", () => {
  it("names a piece's passage for a file", () => {
    expect(passageNameOf("Mozart K545/1", 20)).toBe("Mozart_K545_1-m20");
  });
});

describe("screenAddressOf", () => {
  it("opens the passage at the place's measure and beat", () => {
    expect(screenAddressOf("Beethoven_WoO_64_theme", "m2 b1")).toBe(
      "/analysis?passage=Beethoven_WoO_64_theme&measure=2&beat=1",
    );
  });
});

describe("screenSuffixOf", () => {
  it("gives the address of a place in a prepared passage", () => {
    expect(
      screenSuffixOf(screenLinkOf("Beethoven WoO_64 theme", true), "m2 b1"),
    ).toBe(
      " On the screen: `/analysis?passage=Beethoven_WoO_64_theme&measure=2&beat=1`.",
    );
  });

  it("adds nothing where the passage has not been prepared", () => {
    expect(
      screenSuffixOf(screenLinkOf("Beethoven WoO_64 theme", false), "m2 b1"),
    ).toBe("");
  });
});
