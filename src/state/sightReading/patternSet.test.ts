import * as Pattern from "#state/sightReading/pattern.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";

const firstId = Pattern.catalog[0]?.id ?? "";

const lastId = Pattern.catalog[Pattern.catalog.length - 1]?.id ?? "";

describe("SightReading.PatternSet", () => {
  it("holds every pattern of the catalog", () => {
    expect(Pattern.catalog.length).toBeLessThanOrEqual(PatternSet.capacity);
  });

  it("gives back its ids in catalog order", () => {
    expect(
      PatternSet.toIds(PatternSet.fromIds(["time-4-4", "key-c-major"])),
    ).toEqual(["key-c-major", "time-4-4"]);
  });

  it("leaves out ids that are not in the catalog", () => {
    expect(PatternSet.isEmpty(PatternSet.fromIds(["no-such-pattern"]))).toBe(
      true,
    );
  });

  it("holds the last pattern of the catalog", () => {
    expect(PatternSet.member(lastId, PatternSet.fromIds([lastId]))).toBe(true);
  });

  it("finds a subset", () => {
    expect(
      PatternSet.isSubsetOf(
        PatternSet.fromIds(["time-4-4"]),
        PatternSet.fromIds(["time-4-4", lastId]),
      ),
    ).toBe(true);
  });

  it("finds a set that is not a subset", () => {
    expect(
      PatternSet.isSubsetOf(
        PatternSet.fromIds(["time-4-4", lastId]),
        PatternSet.fromIds(["time-4-4"]),
      ),
    ).toBe(false);
  });

  it("survives being stored as numbers", () => {
    const set = PatternSet.fromIds(["time-4-4", lastId]);
    expect(PatternSet.fromWords(PatternSet.toWords(set))).toEqual(set);
  });

  it("is stored as one number when it holds only the first pattern", () => {
    expect(PatternSet.toWords(PatternSet.fromIds([firstId]))).toEqual([1]);
  });
});
