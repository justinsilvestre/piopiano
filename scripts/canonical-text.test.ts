import { describe, expect, it } from "vitest";
import { canonicalText } from "./canonical-text.ts";

describe("canonicalText", () => {
  it("writes maps the same whatever order their entries were added in", () => {
    expect(
      canonicalText(
        new Map([
          ["b", 1],
          ["a", 2],
        ]),
      ),
    ).toBe(
      canonicalText(
        new Map([
          ["a", 2],
          ["b", 1],
        ]),
      ),
    );
  });

  it("writes sets the same whatever order their members were added in", () => {
    expect(canonicalText(new Set([2, 1]))).toBe(canonicalText(new Set([1, 2])));
  });

  it("writes objects the same whatever order their keys were given in", () => {
    expect(canonicalText({ b: 1, a: 2 })).toBe(canonicalText({ a: 2, b: 1 }));
  });

  it("keeps the order of arrays", () => {
    expect(canonicalText([1, 2])).not.toBe(canonicalText([2, 1]));
  });

  it("tells a field holding undefined from a missing one", () => {
    expect(canonicalText({ a: undefined })).not.toBe(canonicalText({}));
  });

  it("tells negative zero from zero", () => {
    expect(canonicalText(-0)).not.toBe(canonicalText(0));
  });

  it("tells a map from an object with the same entries", () => {
    expect(canonicalText(new Map([["a", 1]]))).not.toBe(
      canonicalText({ a: 1 }),
    );
  });
});
