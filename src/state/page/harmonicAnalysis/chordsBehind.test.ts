import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";
import { barsWithGroupsAt } from "#state/page/harmonicAnalysis/chordGroupsShown.ts";
import { withChordsBehind } from "#state/page/harmonicAnalysis/chordsBehind.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";
import { placedInLane } from "#state/page/harmonicAnalysis/lanePlacement.ts";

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

describe("withChordsBehind, for another chord offered from before its leader begins", () => {
  const leader: Hypothesis = {
    id: "chord-Dm",
    layer: "Harmony",
    label: "Dm/F",
    claim: "A D-minor triad over F.",
  };
  const offered: Hypothesis = {
    id: "chord-Dm:behind:rootAndSeventh:G7",
    layer: "Harmony",
    label: "G7/F",
    claim: "A seventh chord on G over F.",
    offeredBehind: "chord-Dm",
  };
  const written = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 2,
    events: [],
    hypotheses: [leader, offered],
  } satisfies Analysis;
  const shownOf = (hypothesis: Hypothesis, start: number): Shown => ({
    belief: {
      hypothesis,
      span: { start, end: 1 },
      standing: "Live",
      likelihood: 1,
      shortfall: undefined,
      fit: undefined,
      emergedAt: 0,
    },
    isDerived: false,
  });
  const drawn = () =>
    withChordsBehind(
      written,
      0,
      [shownOf(leader, 0.5), shownOf(offered, 0)],
      1,
    ).find(({ belief }) => belief.hypothesis.id === offered.id);

  it("draws it beneath its leader", () => {
    expect(drawn()?.beneath).toBe(leader.id);
  });

  it("draws it as a bar of its own rather than as a lead-in to its leader", () => {
    expect(drawn()?.isTail).toBeUndefined();
  });

  it("draws it over its whole stretch", () => {
    expect(drawn()?.belief.span).toEqual({ start: 0, end: 1 });
  });
});
