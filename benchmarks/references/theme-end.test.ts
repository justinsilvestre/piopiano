import { describe, expect, it } from "vitest";
import { themeEndOf } from "./theme-end";

describe("themeEndOf", () => {
  it("ends the theme before the first measure of the first variation", () => {
    expect(
      themeEndOf("Form: Theme a\nm1 I\nm8 V\nForm: Variation 1 a\nm9 I"),
    ).toBe(8);
  });

  it("is undefined where no variation is marked", () => {
    expect(themeEndOf("m1 I")).toBeUndefined();
  });
});
