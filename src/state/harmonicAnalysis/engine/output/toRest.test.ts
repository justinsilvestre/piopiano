import { describe, expect, it } from "vitest";
import { snapshotAt } from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { restOf } from "#state/harmonicAnalysis/engine/output/toRest.ts";

const analysis = engineClementiSonatina();
const last = snapshotAt(analysis, analysis.events.length - 1);

describe("restOf", () => {
  it("puts a key's rest on its tonic chord", () => {
    expect(restOf(last?.hypotheses.get("key:0:G"))).toContain(
      "at rest on the tonic chord, a G-major triad",
    );
  });

  it("puts no rest in a reading that has none", () => {
    expect(restOf(undefined)).toBeUndefined();
  });
});
