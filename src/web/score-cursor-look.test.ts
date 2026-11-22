import { describe, expect, it } from "vitest";
import { cursorLookOf } from "#web/score-cursor-look.ts";

describe("cursorLookOf", () => {
  describe("without note colors", () => {
    it("is a half-opaque blue while waiting", () => {
      expect(cursorLookOf("waiting", false)).toEqual({
        color: "#2f6fcf",
        alpha: 0.5,
      });
    });

    it("is red after a wrong note", () => {
      expect(cursorLookOf("wrong", false).color).toBe("#d13c3c");
    });
  });

  describe("with note colors", () => {
    it("is a faint grayish blue while waiting", () => {
      expect(cursorLookOf("waiting", true)).toEqual({
        color: "#5078cd",
        alpha: 0.17,
      });
    });

    it("is still red after a wrong note", () => {
      expect(cursorLookOf("wrong", true).color).toBe("#d13c3c");
    });
  });

  it("looks as when idle for a state it does not know", () => {
    expect(cursorLookOf("unknown", false)).toEqual(cursorLookOf("idle", false));
  });
});
