import { describe, expect, it } from "vitest";
import {
  darkerThan,
  hexOf,
  isHexColor,
  lightened,
  mixedWithWhite,
  oklchOf,
  vivid,
} from "#core/color.ts";

const GOLD = "#d9a400";
const BLUE = "#006bbd";
const GREEN = "#1ba300";

describe("hexOf", () => {
  it("gives back the color oklchOf read", () => {
    expect(hexOf(oklchOf("#1f77d0"))).toBe("#1f77d0");
  });

  it("shows a color too intense for a screen at its lightness", () => {
    expect(isHexColor(hexOf({ lightness: 0.5, chroma: 0.9, hue: 1 }))).toBe(
      true,
    );
  });
});

describe("lightened", () => {
  it("makes a color lighter", () => {
    expect(oklchOf(lightened(GOLD)).lightness).toBeGreaterThan(
      oklchOf(GOLD).lightness,
    );
  });

  it("keeps the hue", () => {
    expect(oklchOf(lightened("#6a3fc8")).hue).toBeCloseTo(
      oklchOf("#6a3fc8").hue,
      1,
    );
  });
});

describe("vivid", () => {
  it("raises a dark color's lightness to at least 0.78", () => {
    expect(oklchOf(vivid(BLUE)).lightness).toBeCloseTo(0.78, 2);
  });

  it("keeps the lightness of a color already lighter", () => {
    expect(oklchOf(vivid("#ffdd00")).lightness).toBeCloseTo(
      oklchOf("#ffdd00").lightness,
      2,
    );
  });

  it("keeps the hue", () => {
    expect(oklchOf(vivid(BLUE)).hue).toBeCloseTo(oklchOf(BLUE).hue, 1);
  });

  it("makes the color more intense", () => {
    expect(oklchOf(vivid(GREEN)).chroma).toBeGreaterThan(oklchOf(GREEN).chroma);
  });

  it("gives the most intense color a screen can show", () => {
    const { lightness, chroma, hue } = oklchOf(vivid(BLUE));
    expect(
      oklchOf(hexOf({ lightness, chroma: chroma + 0.02, hue })).chroma,
    ).toBeLessThan(chroma + 0.01);
  });
});

describe("darkerThan", () => {
  it("is 0.3 darker than the color it is set against", () => {
    expect(oklchOf(darkerThan(GREEN, GOLD)).lightness).toBeCloseTo(
      oklchOf(GOLD).lightness - 0.3,
      2,
    );
  });

  it("is never darker than 0.25", () => {
    expect(oklchOf(darkerThan(GOLD, "#202020")).lightness).toBeCloseTo(0.25, 2);
  });

  it("keeps the hue of the color darkened", () => {
    expect(oklchOf(darkerThan(BLUE, GOLD)).hue).toBeCloseTo(
      oklchOf(BLUE).hue,
      1,
    );
  });
});

describe("mixedWithWhite", () => {
  it("mixes each channel toward white by the share given", () => {
    expect(mixedWithWhite("#006bbd", 0.8)).toBe("#cce1f2");
  });
});

describe("isHexColor", () => {
  it("rejects a color without six digits", () => {
    expect(isHexColor("#abc")).toBe(false);
  });
});
