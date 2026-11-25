import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Placed } from "#state/page/harmonicAnalysis/lanePlacement.ts";
import { tailFinder } from "#state/page/harmonicAnalysis/tails.ts";

/** The Italian sixth on B♭ heard from beat 4, offered from beat 3 over D, before its bass arrives, as at K284/1 m. 16. */
describe("tailFinder, for an augmented sixth chord heard from an earlier beat over another bass", () => {
  const chord = (id: string, label: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label,
    claim: "",
  });
  const analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [],
  } satisfies Analysis;
  const placedOf = (
    hypothesis: Hypothesis,
    start: number,
    tailOf?: string,
  ): Placed => ({
    belief: {
      hypothesis,
      span: { start, end: 1 },
      standing: "Live",
      likelihood: 0.5,
      shortfall: undefined,
      fit: undefined,
      emergedAt: 0,
    },
    start,
    end: tailOf === undefined ? 1 : 0.75,
    row: tailOf === undefined ? 0 : 1,
    ...(tailOf === undefined ? {} : { tailOf }),
  });
  const leader = placedOf(chord("It", "B♭It⁺⁶"), 0.75);
  const leadIn = placedOf(
    {
      ...chord("It earlier", "B♭It⁺⁶/D"),
      claim: "The notes here form an Italian sixth chord on B♭, over D.",
    },
    0.5,
    "It",
  );
  const tail = () =>
    tailFinder(analysis, [leader, leadIn], () => "Behind")(leadIn);

  it("names it by the chord alone, since the chord is named by its own bass", () => {
    expect(tail()?.labelForms).toEqual(["B♭It⁺⁶"]);
  });

  it("says that chord may begin there", () => {
    expect(tail()?.sentence).toMatch(/^B♭It⁺⁶ may already begin here/);
  });

  it("says what the notes there form", () => {
    expect(tail()?.sentence).toContain(
      "The notes here form an Italian sixth chord on B♭, over D.",
    );
  });
});
