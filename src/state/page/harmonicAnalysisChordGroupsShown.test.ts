import { describe, expect, it } from "vitest";
import { hypothesesOf } from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { barsWithGroupsAt } from "#state/page/harmonicAnalysisChordGroupsShown.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";

const analysis = engineClementiSonatina();

/** The groups at an event, each as its readings' labels and lines. */
function groupsAt(eventIndex: number): string[][] {
  const { groups } = barsWithGroupsAt(
    analysis,
    eventIndex,
    interpretationFollowed(analysis, eventIndex, undefined)?.memberIds,
    undefined,
  );
  return [...groups.values()].map((group) =>
    group.readings.map(
      ({ belief, difference }) => `${belief.hypothesis.label}: ${difference}`,
    ),
  );
}

describe("barsWithGroupsAt", () => {
  it("gathers the rival readings of the diminished chord in measure 6 of Clementi's Sonatina", () => {
    expect(groupsAt(36)).toEqual([
      [
        "F♯ø7: The same chord, until beat 4½ of m. 6",
        "F♯°: Without the E, from beat 4½ of m. 6",
      ],
    ]);
  });

  it("draws a group as one bar in place of its readings", () => {
    const { shown } = barsWithGroupsAt(
      analysis,
      36,
      interpretationFollowed(analysis, 36, undefined)?.memberIds,
      undefined,
    );
    expect(
      shown.filter(({ belief }) => belief.hypothesis.label === "F♯°"),
    ).toHaveLength(0);
  });

  it("keeps a bar of its own for the diminished seventh heard from beat 3, offered behind the chord heard", () => {
    const { shown } = barsWithGroupsAt(
      analysis,
      36,
      interpretationFollowed(analysis, 36, undefined)?.memberIds,
      undefined,
    );
    expect(
      shown.filter(({ belief }) => belief.hypothesis.label === "F♯ø7/C"),
    ).toHaveLength(1);
  });

  it("keeps a bar for the chosen reading", () => {
    const chosen = hypothesesOf(analysis).find(
      (each) => each.id === "chord:36:F♯°",
    );
    const { shown } = barsWithGroupsAt(
      analysis,
      36,
      interpretationFollowed(analysis, 36, chosen?.id)?.memberIds,
      chosen?.id,
    );
    expect(
      shown.some(({ belief }) => belief.hypothesis.id === chosen?.id),
    ).toBe(true);
  });
});
