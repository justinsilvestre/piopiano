import { describe, expect, it } from "vitest";
import { restOf } from "#state/harmonicAnalysis/engine/toRest.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";

const last = engineClementiSonatina().snapshots?.at(-1);

describe("restOf", () => {
  it("puts a key's rest on its tonic chord", () => {
    expect(restOf(last?.hypotheses.get("key:35:G"))).toContain(
      "at rest on the tonic chord, a G-major triad",
    );
  });

  it("puts no rest in a reading that has none", () => {
    expect(restOf(undefined)).toBeUndefined();
  });
});
