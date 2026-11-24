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

/**
 * C minor heard twice, with F minor over C offered behind each from its beginning to the same end, as a bass note held on may imply,
 * and each read as iv⁶₄.
 */
describe("withChordsBehind, for chords of the same name offered behind two leaders", () => {
  const chord = (id: string, offeredBehind?: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label: id.startsWith("Fm") ? "Fm/C" : "Cm",
    claim: "",
    ...(offeredBehind === undefined
      ? {}
      : { offeredBehind, dependsOn: [offeredBehind] }),
  });
  const numeral = (id: string, over: string): Hypothesis => ({
    id,
    layer: "Function",
    label: "Cm: iv⁶₄",
    claim: "",
    dependsOn: [over],
  });
  const hypotheses = [
    chord("Cm 1"),
    chord("Cm 2"),
    chord("Fm/C 1", "Cm 1"),
    chord("Fm/C 2", "Cm 2"),
    numeral("iv⁶₄ 1", "Fm/C 1"),
    numeral("iv⁶₄ 2", "Fm/C 2"),
  ];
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
    hypotheses,
  } satisfies Analysis;
  const spans: Readonly<Record<string, readonly [number, number]>> = {
    "Cm 1": [0, 0.25],
    "Cm 2": [0.5, 0.75],
    "Fm/C 1": [0, 1],
    "Fm/C 2": [0.5, 1],
    "iv⁶₄ 1": [0, 1],
    "iv⁶₄ 2": [0.5, 1],
  };
  const shown = hypotheses.map(
    (hypothesis): Shown => ({
      belief: {
        hypothesis,
        span: {
          start: spans[hypothesis.id]?.[0] ?? 0,
          end: spans[hypothesis.id]?.[1],
        },
        standing: "Live",
        likelihood: 0.5,
        shortfall: undefined,
        fit: undefined,
        emergedAt: 0,
      },
      isDerived: false,
    }),
  );
  const drawnIds = () =>
    withChordsBehind(written, 0, shown, 1).map(
      ({ belief }) => belief.hypothesis.id,
    );

  it("draws the numeral of the chord drawn, and not that of the one left out", () => {
    const chordDrawn = drawnIds().find((id) => id.startsWith("Fm/C"));
    expect(drawnIds().filter((id) => id.startsWith("iv"))).toEqual([
      `iv⁶₄ ${chordDrawn?.slice(-1)}`,
    ]);
  });
});
