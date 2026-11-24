import { describe, expect, it } from "vitest";
import { hypothesesOf } from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { barsWithGroupsAt } from "#state/page/harmonicAnalysis/chordGroupsShown.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";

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

  /**
   * Hearings of Clementi's Sonatina, Op. 36 No. 1, reviewed by ear in this project, with no source found for them.
   * A test that a reading is offered stays hard. A test that a reading is preferred, or that another is absent, gives way to a change backed by a source that speaks to this place.
   */
  describe("on the opening of Clementi's Sonatina, reviewed by ear", () => {
    it("gathers the rival readings of the diminished chord in measure 6", () => {
      expect(groupsAt(36)).toEqual([
        [
          "F♯ø7: The same chord, until beat 4½ of m. 6",
          "F♯°: Without the E, from beat 4½ of m. 6",
        ],
      ]);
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
  });
});
