import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { barsWithGroupsAt } from "#state/page/harmonicAnalysisChordGroupsShown.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import { placedInLane } from "#state/page/harmonicAnalysisLanePlacement.ts";

const analysis = engineClementiSonatina();

/** The bars of the chords row at an event, with nothing chosen. */
function chordsAt(eventIndex: number) {
  const { shown } = barsWithGroupsAt(
    analysis,
    eventIndex,
    interpretationFollowed(analysis, eventIndex, undefined)?.memberIds,
    undefined,
  );
  return shown.filter(({ belief }) => belief.hypothesis.layer === "Harmony");
}

function heardFromBeat3(eventIndex: number) {
  return chordsAt(eventIndex).filter(
    ({ belief }) => belief.hypothesis.label === "F♯ø7/C",
  );
}

describe("withChordsBehind, for the half-diminished seventh heard from beat 3 of measure 6 of Clementi's Sonatina", () => {
  it("draws it beneath the chord it is offered behind", () => {
    expect(heardFromBeat3(36)[0]?.beneath).toBe("chord:35:F♯ø7");
  });

  it("draws it over the stretch before that chord begins, leading into it", () => {
    expect(heardFromBeat3(36)[0]?.belief.span).toEqual({
      start: 5.5,
      end: 5.75,
    });
  });

  it("draws one bar where two readings offered behind have its name", () => {
    expect(heardFromBeat3(37)).toHaveLength(1);
  });

  it("lies in the row below the chord it is offered behind", () => {
    const placed = placedInLane(analysis, 36, chordsAt(36));
    const rowOf = (label: string) =>
      placed.find(({ belief }) => belief.hypothesis.label === label)?.row ?? -1;
    expect(rowOf("F♯ø7/C")).toBe(rowOf("F♯ø7") + 1);
  });
});
