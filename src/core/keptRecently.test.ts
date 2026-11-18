import { describe, expect, it } from "vitest";
import { keptRecently } from "#core/keptRecently.ts";

describe("keptRecently", () => {
  it("works out a value not kept yet", () => {
    expect(keptRecently(new Map(), "a", 2, () => 1)).toBe(1);
  });

  it("gives back the value kept rather than working it out again", () => {
    const values = new Map([["a", 1]]);
    expect(keptRecently(values, "a", 2, () => 2)).toBe(1);
  });

  it("forgets the value asked for least recently once over the limit", () => {
    const values = new Map([
      ["a", 1],
      ["b", 2],
    ]);
    keptRecently(values, "a", 2, () => 0);
    keptRecently(values, "c", 2, () => 3);
    expect([...values.keys()]).toEqual(["a", "c"]);
  });

  it("keeps a value worked out as undefined", () => {
    const values = new Map<string, number | undefined>([["a", undefined]]);
    expect(keptRecently(values, "a", 2, () => 1)).toBeUndefined();
  });
});
