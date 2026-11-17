import { describe, expect, it } from "vitest";
import { equals } from "#core/equals.ts";

describe("equals", () => {
  it("compares objects by their fields", () => {
    expect(equals({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true);
  });

  it("tells objects with a field of another value apart", () => {
    expect(equals({ a: 1 }, { a: 2 })).toBe(false);
  });

  it("counts a field holding undefined as absent", () => {
    expect(equals({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });

  it("counts a missing field as absent on either side", () => {
    expect(equals({ a: 1 }, { a: 1, b: undefined })).toBe(true);
  });

  it("tells an object with an extra field apart", () => {
    expect(equals({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it("compares arrays item by item", () => {
    expect(equals([1, { a: 2 }], [1, { a: 2 }])).toBe(true);
  });

  it("tells arrays of other lengths apart", () => {
    expect(equals([1], [1, undefined])).toBe(false);
  });

  it("compares maps by their entries", () => {
    expect(equals(new Map([["a", { b: 1 }]]), new Map([["a", { b: 1 }]]))).toBe(
      true,
    );
  });

  it("compares sets by their members", () => {
    expect(equals(new Set([1, 2]), new Set([2, 1]))).toBe(true);
  });

  it("counts NaN as equal to NaN", () => {
    expect(equals(Number.NaN, Number.NaN)).toBe(true);
  });
});
