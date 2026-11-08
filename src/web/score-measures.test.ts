import { describe, expect, it } from "vitest";
import { barlineOf } from "./score-measures";

describe("barlineOf", () => {
  it("reads two thin lines as a double bar", () => {
    expect(barlineOf("light-light")).toBe("double");
  });

  it("reads a thin and a thick line as a final bar", () => {
    expect(barlineOf("light-heavy")).toBe("final");
  });

  it("reads a regular barline as a single bar", () => {
    expect(barlineOf("regular")).toBe("single");
  });

  it("reads a missing style as a single bar", () => {
    expect(barlineOf(undefined)).toBe("single");
  });
});
