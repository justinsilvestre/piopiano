import { describe, expect, it } from "vitest";
import { MapWithFallback } from "#state/harmonicAnalysis/engine/collections/mapWithFallback.ts";

const map = () => new MapWithFallback(new Map([["a", 1]]), new Map([["b", 2]]));

describe("MapWithFallback", () => {
  it("answers a lookup from the other map where it has no entry", () => {
    expect(map().get("b")).toBe(2);
  });

  it("knows a key the other map holds", () => {
    expect(map().has("b")).toBe(true);
  });

  it("lists only its own entries", () => {
    expect([...map().keys()]).toEqual(["a"]);
  });
});
