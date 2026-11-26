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

/** B7 heard from beat 2, offered behind from the downbeat before it, each read as V⁷/vi in G major. */
describe("withChordsBehind, for the numeral of a chord heard from an earlier beat", () => {
  const leader: Hypothesis = {
    id: "B7",
    layer: "Harmony",
    label: "B7",
    claim: "",
  };
  const earlier: Hypothesis = {
    id: "B7:behind:earlierBeat:B7",
    layer: "Harmony",
    label: "B7",
    claim: "",
    offeredBehind: "B7",
    dependsOn: ["B7"],
  };
  const numeral = (id: string, over: string): Hypothesis => ({
    id,
    layer: "Function",
    label: "G: V⁷/vi",
    claim: "",
    dependsOn: [over],
  });
  const hypotheses = [
    leader,
    earlier,
    numeral("V⁷/vi", "B7"),
    numeral("V⁷/vi earlier", earlier.id),
  ];
  const written = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [],
    hypotheses,
  } satisfies Analysis;
  const starts: Readonly<Record<string, number>> = {
    B7: 0.25,
    "B7:behind:earlierBeat:B7": 0,
    "V⁷/vi": 0.25,
    "V⁷/vi earlier": 0,
  };
  const shown = hypotheses.map(
    (hypothesis): Shown => ({
      belief: {
        hypothesis,
        span: { start: starts[hypothesis.id] ?? 0, end: 0.5 },
        standing: "Live",
        likelihood: 1,
        shortfall: undefined,
        fit: undefined,
        emergedAt: 0,
      },
      isDerived: false,
    }),
  );
  const drawn = () =>
    withChordsBehind(written, 0, shown, 1).find(
      ({ belief }) => belief.hypothesis.id === "V⁷/vi earlier",
    );

  it("draws it beneath the same numeral of the chord heard", () => {
    expect(drawn()?.beneath).toBe("V⁷/vi");
  });

  it("draws it as a lead-in to that numeral", () => {
    expect(drawn()?.isTail).toBe(true);
  });

  it("draws it over the stretch before that numeral begins", () => {
    expect(drawn()?.belief.span).toEqual({ start: 0, end: 0.25 });
  });

  it("draws one bar where the numeral of another chord offered behind has its name over the same music", () => {
    const other: Hypothesis = {
      id: "E7:behind:oldChordThroughLeap:B7",
      layer: "Harmony",
      label: "B7/E",
      claim: "",
      offeredBehind: "E7",
    };
    const its = numeral("V⁷/vi through leap", other.id);
    const more = [other, its].map(
      (hypothesis): Shown => ({
        belief: {
          hypothesis,
          span: { start: 0, end: 0.25 },
          standing: "Live",
          likelihood: 0.5,
          shortfall: undefined,
          fit: undefined,
          emergedAt: 0,
        },
        isDerived: false,
      }),
    );
    const drawnNumerals = withChordsBehind(
      { ...written, hypotheses: [...hypotheses, other, its] },
      0,
      [...shown, ...more],
      1,
    ).filter(
      ({ belief }) =>
        belief.hypothesis.layer === "Function" && belief.span.start < 0.25,
    );
    expect(drawnNumerals).toHaveLength(1);
  });

  it("draws no lead-in to the numeral where the chord's own lead-in is not drawn", () => {
    const withoutEarlierChord = shown.filter(
      ({ belief }) => belief.hypothesis.id !== earlier.id,
    );
    expect(
      withChordsBehind(written, 0, withoutEarlierChord, 1).map(
        ({ belief }) => belief.hypothesis.id,
      ),
    ).not.toContain("V⁷/vi earlier");
  });
});

/**
 * B♭7 offered behind G minor twice over the same music, as at K457/1 m. 64, each read as V⁷ in E♭ major.
 * The chord offered the first way is the less likely, and its numeral the likelier.
 */
describe("withChordsBehind, for two chords of one name offered behind one leader", () => {
  const chord = (id: string, offeredBehind?: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label: id === "Gm" ? "Gm/B♭" : "B♭7",
    claim: "",
    ...(offeredBehind === undefined
      ? {}
      : { offeredBehind, dependsOn: [offeredBehind] }),
  });
  const numeral = (id: string, over: string): Hypothesis => ({
    id,
    layer: "Function",
    label: "E♭: V⁷",
    claim: "",
    dependsOn: [over],
  });
  const hypotheses = [
    chord("Gm"),
    chord("B♭7 first", "Gm"),
    chord("B♭7 second", "Gm"),
    numeral("V⁷ first", "B♭7 first"),
    numeral("V⁷ second", "B♭7 second"),
  ];
  const likelihoods: Readonly<Record<string, number>> = {
    Gm: 1,
    "B♭7 first": 0.4,
    "B♭7 second": 0.5,
    "V⁷ first": 0.5,
    "V⁷ second": 0.45,
  };
  const written = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [],
    hypotheses,
  } satisfies Analysis;
  const shown = hypotheses.map(
    (hypothesis): Shown => ({
      belief: {
        hypothesis,
        span: { start: 0, end: 1 },
        standing: "Live",
        likelihood: likelihoods[hypothesis.id] ?? 0,
        shortfall: undefined,
        fit: undefined,
        emergedAt: 0,
      },
      isDerived: false,
    }),
  );

  it("draws the numeral of the chord drawn", () => {
    expect(
      withChordsBehind(written, 0, shown, 1)
        .map(({ belief }) => belief.hypothesis.id)
        .filter((id) => id.startsWith("V⁷")),
    ).toEqual(["V⁷ second"]);
  });
});

/** A chord offered behind two chords heard one after another, both certain, as a chord a lone line implies may be. */
describe("withChordsBehind, for a chord offered behind two leaders as likely", () => {
  const leader = (id: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label: id,
    claim: "",
  });
  const offered = (label: string, leaders: readonly string[]): Hypothesis => ({
    id: `${label}:behind`,
    layer: "Harmony",
    label,
    claim: "",
    offeredBehind: leaders[0],
    dependsOn: leaders,
  });
  const spans: Readonly<Record<string, readonly [number, number]>> = {
    Am: [0.25, 0.5],
    C: [0.5, 1],
    "C:behind": [0, 1],
    "Dm:behind": [0.5, 1],
  };
  const beneathOf = (hypothesis: Hypothesis) => {
    const hypotheses = [leader("Am"), leader("C"), hypothesis];
    const written = {
      title: "",
      composer: "",
      excerpt: "",
      musicXml: "",
      firstMeasureNumber: 1,
      measureLength: 1,
      beatLength: 0.25,
      length: 1,
      events: [],
      hypotheses,
    } satisfies Analysis;
    const shown = hypotheses.map(
      (each): Shown => ({
        belief: {
          hypothesis: each,
          span: { start: spans[each.id]?.[0] ?? 0, end: spans[each.id]?.[1] },
          standing: "Live",
          likelihood: each.offeredBehind === undefined ? 1 : 0.5,
          shortfall: undefined,
          fit: undefined,
          emergedAt: 0,
        },
        isDerived: false,
      }),
    );
    return withChordsBehind(written, 0, shown, 1).find(
      ({ belief }) => belief.hypothesis.id === hypothesis.id,
    )?.beneath;
  };

  it("draws it beneath the leader of its own chord, so that it leads into that chord", () => {
    expect(beneathOf(offered("C", ["Am", "C"]))).toBe("C");
  });

  it("draws it beneath the same leader whichever order its leaders are listed in", () => {
    expect(beneathOf(offered("Dm", ["C", "Am"]))).toBe(
      beneathOf(offered("Dm", ["Am", "C"])),
    );
  });
});

/**
 * C heard on beat 2 and the German sixth on C on beat 3, each also offered from beat 1, as at K283/3 m. 134.
 * The two chords offered from beat 1 share a root but lead into different chords.
 */
describe("withChordsBehind, for chords on one root offered from one beat before two chords heard one after another", () => {
  const chord = (
    id: string,
    label: string,
    offeredBehind?: string,
  ): Hypothesis => ({
    id,
    layer: "Harmony",
    label,
    claim: "",
    ...(offeredBehind === undefined
      ? {}
      : { offeredBehind, dependsOn: [offeredBehind] }),
  });
  const hypotheses = [
    chord("C", "C"),
    chord("CGer", "CGer⁺⁶"),
    chord("C earlier", "C", "C"),
    chord("CGer earlier", "CGer⁺⁶", "CGer"),
  ];
  const written = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [],
    hypotheses,
  } satisfies Analysis;
  const spans: Readonly<Record<string, readonly [number, number]>> = {
    C: [0.25, 0.5],
    CGer: [0.5, 1],
    "C earlier": [0, 0.5],
    "CGer earlier": [0, 1],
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
        likelihood: hypothesis.offeredBehind === undefined ? 1 : 0.5,
        shortfall: undefined,
        fit: undefined,
        emergedAt: 0,
      },
      isDerived: false,
    }),
  );

  it("draws the tail of each", () => {
    expect(
      withChordsBehind(written, 0, shown, 1)
        .filter((bar) => bar.isTail)
        .map(({ belief }) => belief.hypothesis.id),
    ).toEqual(["C earlier", "CGer earlier"]);
  });
});
