// @vitest-environment jsdom
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { musicXml } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaScore.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { extractFromXml } from "#web/score-extraction.ts";

describe("clementiSonatinaSteps", () => {
  it("are the steps the app reads from the Clementi score", async () => {
    const extracted = (await extractFromXml(musicXml)).steps;
    if (process.env.WRITE_STEPS === "1")
      writeFileSync(
        "src/state/harmonicAnalysis/clementiSonatinaSteps.ts",
        `/** The steps the app reads from the Clementi score in \`clementiSonatinaScore.ts\`, kept so the analysis can be worked out without a DOM. Regenerate with WRITE_STEPS=1 and the test beside \`#web/score-extraction.ts\`. */\nimport type { Step } from "#state/score/step.ts";\n\nexport const steps: readonly Step[] = ${withUndefined(extracted)};\n`,
      );
    expect(steps).toEqual(extracted);
  });
});

/** The steps as TypeScript source, keeping the fields that hold `undefined`, which JSON would drop. */
function withUndefined(value: unknown): string {
  return JSON.stringify(value, (_, field) =>
    field === undefined ? MISSING : field,
  ).replaceAll(`"${MISSING}"`, "undefined");
}

const MISSING = "__undefined__";
