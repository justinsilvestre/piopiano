import { describe, expect, it } from "vitest";
import { hexOf, isHexColor, lightened, oklchOf } from "#core/color.ts";

const GOLD = "#d9a400";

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

describe("isHexColor", () => {
  it("rejects a color without six digits", () => {
    expect(isHexColor("#abc")).toBe(false);
  });
});
