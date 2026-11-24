import { describe, expect, it } from "vitest";
import { LayeredMap } from "#state/harmonicAnalysis/engine/collections/layeredMap.ts";

function mapOf(entries: readonly (readonly [string, number])[]) {
  const map = new LayeredMap<number>();
  for (const [key, value] of entries) map.set(key, value);
  return map;
}

describe("LayeredMap", () => {
  it("finds what was set", () => {
    expect(mapOf([["a", 1]]).get("a")).toBe(1);
  });

  it("finds in a copy what was set in the map it was made from", () => {
    expect(new LayeredMap(mapOf([["a", 1]])).get("a")).toBe(1);
  });

  it("leaves the map a copy was made from as it was when the copy changes", () => {
    const original = mapOf([["a", 1]]);
    new LayeredMap(original).set("a", 2);
    expect(original.get("a")).toBe(1);
  });

  it("leaves a copy as it was when the map it was made from changes", () => {
    const original = mapOf([["a", 1]]);
    const copy = new LayeredMap(original);
    original.set("a", 2);
    expect(copy.get("a")).toBe(1);
  });

  describe("after many copies", () => {
    it("still finds the latest value", () => {
      let map = mapOf([["a", 0]]);
      for (let index = 1; index <= 20; index++) {
        map = new LayeredMap(map);
        map.set(index % 2 === 0 ? "a" : `key${index}`, index);
      }
      expect(map.get("a")).toBe(20);
    });
  });
});
