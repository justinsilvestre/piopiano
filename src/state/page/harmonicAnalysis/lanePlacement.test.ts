import { describe, expect, it } from "vitest";
import {
  type Analysis,
  type Hypothesis,
  hypothesesOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { type Belief, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { cadentialSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { bass } from "#state/harmonicAnalysis/patterns/voice.ts";
import {
  barsShownAt,
  type Shown,
} from "#state/page/harmonicAnalysis/barsShown.ts";
import {
  placedInLane,
  rankShownFinder,
} from "#state/page/harmonicAnalysis/lanePlacement.ts";
import { withNotesAboveBass } from "#state/page/harmonicAnalysis/notesAboveBassForTest.ts";

const bassReading = (id: string): Hypothesis => ({
  id,
  layer: "Voice",
  label: id,
  claim: "",
  pattern: bass,
});

function analysisOf(...hypotheses: readonly Hypothesis[]): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [0, 0.25, 0.5, 0.75].map((onset) => ({
      onset,
      heard: "",
      revisions: [],
    })),
    hypotheses,
  };
}

/**
 * The rows of bars for the hypotheses given, each over the stretch given and as likely as given (or certain), by id,
 * with the readings `chordRows` names lying in line with their chords' rows.
 */
function rowsOf(
  analysis: Analysis,
  spans: Readonly<
    Record<string, readonly [start: number, end: number, likelihood?: number]>
  >,
  chordRows?: Readonly<Record<string, number>>,
): Readonly<Record<string, number>> {
  const shown = hypothesesOf(analysis).flatMap((hypothesis) => {
    const [start, end, likelihood = 1] = spans[hypothesis.id] ?? [];
    if (start === undefined) return [];
    const belief: Belief = {
      hypothesis,
      span: { start, end },
      standing: "Live",
      likelihood,
      shortfall: undefined,
      fit: undefined,
      emergedAt: 0,
    };
    return [
      {
        belief,
        isDerived: (hypothesis.dependsOn ?? []).length > 0,
      },
    ];
  });
  return Object.fromEntries(
    placedInLane(
      analysis,
      3,
      shown,
      chordRows === undefined
        ? undefined
        : (belief) => chordRows[belief.hypothesis.id],
    ).map((bar) => [bar.belief.hypothesis.id, bar.row]),
  );
}

describe("placedInLane, in the voices lane", () => {
  const low = bassReading("low");
  const lowRival = bassReading("lowRival");

  it("puts the bass in the top row", () => {
    const rows = rowsOf(analysisOf(low), { low: [0, 1] });
    expect(rows.low).toBe(0);
  });

  it("draws a reading of the bass only over the stretch the best path of the bass takes it", () => {
    const passage: Analysis = {
      ...analysisOf(low, lowRival),
      events: analysisOf().events.map((event, index) =>
        index === 3
          ? {
              ...event,
              rankings: {
                Voice: {
                  best: [
                    { id: "low", from: 0, to: 1 },
                    { id: "lowRival", from: 1, to: 4 },
                  ],
                  alternatives: [],
                  margin: 2,
                },
              },
            }
          : event,
      ),
    };
    const shown = [
      { id: "low", span: [0, 1] },
      { id: "lowRival", span: [0.25, 1] },
    ].map(({ id, span: [start, end] }) => ({
      belief: {
        hypothesis: hypothesesOf(passage).find(
          (each) => each.id === id,
        ) as Hypothesis,
        span: { start: start as number, end: end as number },
        standing: "Live" as const,
        likelihood: 1,
        shortfall: undefined,
        fit: undefined,
        emergedAt: 0,
      },
      isDerived: false,
    }));
    const placed = placedInLane(passage, 3, shown).find(
      (bar) => bar.belief.hypothesis.id === "low",
    );
    expect(placed?.end).toBe(0.25);
  });

  describe("where the best path of the bass takes a note above the real bass of its chord", () => {
    /** The bass on note 0 from the start, and the path's bass on note 1, which the chord hears above its real bass, from the second event. */
    const written: Analysis = {
      ...analysisOf({ ...low, noteIds: [0] }, { ...lowRival, noteIds: [1] }),
      notes: [0, 1].map((id) => ({
        id,
        midi: 60 + id,
        spelling: { letter: "C", alter: 0 },
        onset: id / 4,
        end: 1,
        eventIndex: id,
        lineId: 0,
      })),
      events: analysisOf().events.map((event, index) => ({
        ...event,
        rankings:
          index === 3
            ? {
                Voice: {
                  best: [
                    { id: "low", from: 0, to: 1 },
                    { id: "lowRival", from: 1, to: 4 },
                  ],
                  alternatives: [],
                  margin: 2,
                },
              }
            : undefined,
      })),
    };
    const passage = withNotesAboveBass(written, 3, [1]);
    const placed = placedInLane(
      passage,
      3,
      ["low", "lowRival"].map((id) => ({
        belief: {
          hypothesis: hypothesesOf(passage).find(
            (each) => each.id === id,
          ) as Hypothesis,
          span: { start: 0, end: 1 },
          standing: "Live" as const,
          likelihood: 1,
          shortfall: undefined,
          fit: undefined,
          emergedAt: 0,
        },
        isDerived: false,
      })),
    );

    it("draws the bass before it on beneath it", () => {
      expect(
        placed.find((bar) => bar.belief.hypothesis.id === "low")?.end,
      ).toBe(1);
    });

    it("draws no bar for the reading of the bass on that note", () => {
      expect(
        placed.some((bar) => bar.belief.hypothesis.id === "lowRival"),
      ).toBe(false);
    });
  });

  it("puts a rival reading of the bass beneath the bass", () => {
    const rows = rowsOf(analysisOf(low, lowRival), {
      low: [0, 1],
      lowRival: [0.5, 1],
    });
    expect(rows.lowRival).toBe(1);
  });
});

describe("placedInLane, in the cadences lane", () => {
  const cadence = (id: string): Hypothesis => ({
    id,
    layer: "Cadence",
    label: id,
    claim: "",
  });
  const passage = {
    ...analysisOf(cadence("early"), cadence("late")),
    measureLength: 0.25,
  };

  it("puts a cadence beneath one that falls within the room its name takes", () => {
    const rows = rowsOf(passage, { early: [0.25, 0.5], late: [0.75, 1] });
    expect(rows.late).toBe(1);
  });

  it("puts a cadence in the row of one that falls well before it", () => {
    const rows = rowsOf(passage, { early: [0, 0.25], late: [0.75, 1] });
    expect(rows.late).toBe(0);
  });
});

describe("placedInLane, in a lane with rival readings", () => {
  const key = (id: string, dependsOn: readonly string[] = []): Hypothesis => ({
    id,
    layer: "Key",
    label: id,
    claim: "",
    dependsOn,
  });
  const passage = analysisOf(
    key("unlikely"),
    key("likely"),
    key("change", ["likely"]),
  );

  it("puts the likeliest reading on top", () => {
    const rows = rowsOf(passage, {
      unlikely: [0, 1, 0.2],
      likely: [0, 1, 0.8],
    });
    expect(rows.likely).toBe(0);
  });

  it("puts a reading that stands on its own above an equally likely reading resting on it", () => {
    const rows = rowsOf(passage, {
      change: [0, 1, 0.5],
      likely: [0, 1, 0.5],
    });
    expect([rows.likely, rows.change]).toEqual([0, 1]);
  });
});

describe("placedInLane, under different interpretations highlighted", () => {
  const key = (id: string): Hypothesis => ({
    id,
    layer: "Key",
    label: id,
    claim: "",
  });
  const passage: Analysis = {
    ...analysisOf(key("likely"), key("unlikely")),
    events: [
      heard(
        0,
        "",
        emerged("likely", { start: 0, end: 1 }, because("Continuity", 0.8, "")),
        emerged(
          "unlikely",
          { start: 0, end: 1 },
          because("Continuity", 0.2, ""),
        ),
      ),
    ],
  };
  const idsFromTheTop = (memberIds: ReadonlySet<string>) =>
    [...placedInLane(passage, 0, barsShownAt(passage, 0, memberIds, undefined))]
      .sort((first, second) => first.row - second.row)
      .map((bar) => bar.belief.hypothesis.id);

  it("keeps the same order whichever interpretation is highlighted", () => {
    expect(idsFromTheTop(new Set(["unlikely"]))).toEqual(
      idsFromTheTop(new Set(["likely"])),
    );
  });
});

/** A numeral and a cadential six-four over the same chord, neither a rival of the other, so that the most likely way of hearing takes both. */
describe("rankShownFinder", () => {
  const reading = (id: string, layer: Hypothesis["layer"]): Hypothesis => ({
    id,
    layer,
    label: id,
    claim: "",
  });
  const passage: Analysis = {
    ...analysisOf(
      reading("numeral", "Function"),
      reading("cad", "Function"),
      reading("key", "Key"),
    ),
    events: [
      heard(
        0,
        "",
        ...["numeral", "cad", "key"].map((id) =>
          emerged(id, { start: 0, end: 1 }, because("Continuity", 1, "")),
        ),
      ),
    ],
  };
  const rankOf = (id: string, memberIds: ReadonlySet<string> | undefined) =>
    rankShownFinder(
      passage,
      0,
      memberIds,
    )(
      beliefsAt(passage, 0).find((each) => each.hypothesis.id === id) as Belief,
    );

  it("finds a reading of the most likely way of hearing the most likely where the way followed takes it", () => {
    expect(rankOf("cad", new Set(["numeral", "cad", "key"]))).toBe(
      "MostLikely",
    );
  });

  it("finds a reading of the numerals lane that the way followed does not take no more than close, where the analysis does not work out likelihoods", () => {
    expect(rankOf("cad", new Set(["numeral", "key"]))).toBe("Close");
  });

  it("finds a key the most likely whatever the way followed takes", () => {
    expect(rankOf("key", new Set(["numeral"]))).toBe("MostLikely");
  });

  it("finds a reading at full likelihood that the way followed does not take the most likely, where the analysis works out likelihoods", () => {
    const [event] = passage.events;
    const workedOut: Analysis = {
      ...passage,
      events: event
        ? [{ ...event, likelihoods: new Map([["cad", 1]]), rankings: {} }]
        : [],
    };
    const cad = beliefsAt(workedOut, 0).find(
      (each) => each.hypothesis.id === "cad",
    ) as Belief;
    expect(
      rankShownFinder(workedOut, 0, new Set(["numeral", "key"]))(cad),
    ).toBe("MostLikely");
  });
});

/** Over a chord heard as C: I⁶₄ in the first half, a cadential six-four reading that chord, and two progressions over the whole. */
describe("placedInLane, in the numerals lane", () => {
  const reading = (
    id: string,
    layer: Hypothesis["layer"],
    dependsOn: readonly string[] = [],
    pattern?: Pattern,
  ): Hypothesis => ({
    id,
    layer,
    label: id,
    claim: "",
    dependsOn,
    ...(pattern === undefined ? {} : { pattern }),
  });
  const passage = analysisOf(
    reading("chord", "Harmony"),
    reading("next chord", "Harmony"),
    reading("numeral", "Function", ["chord"]),
    reading("sequence", "Function", ["chord", "next chord"]),
    reading("cad", "Function", ["numeral"], cadentialSixFour),
    reading("progression", "Function", ["numeral"]),
    reading("other progression", "Function", ["numeral"]),
  );

  it("puts a reading of one chord beside its numeral, above a likelier reading of several chords", () => {
    const rows = rowsOf(passage, {
      numeral: [0, 0.5],
      cad: [0, 0.5, 0.3],
      progression: [0, 1],
    });
    expect(rows.cad).toBe(1);
  });

  it("puts a reading of one chord above a likelier sequence of chords", () => {
    const rows = rowsOf(passage, {
      numeral: [0, 0.5, 0.5],
      sequence: [0, 1],
    });
    expect(rows.numeral).toBe(0);
  });

  it("puts a likelier reading of one chord above the numeral it competes with", () => {
    const rows = rowsOf(passage, {
      numeral: [0, 0.5, 0.4],
      cad: [0, 0.5, 1],
    });
    expect(rows.cad).toBe(0);
  });

  it("puts the likelier of two readings of several chords on top", () => {
    const rows = rowsOf(passage, {
      progression: [0, 1, 0.4],
      "other progression": [0, 1, 0.8],
    });
    expect(rows["other progression"]).toBe(0);
  });

  describe("with the rows of the chords given", () => {
    const withCopy = analysisOf(
      reading("chord", "Harmony"),
      reading("copy", "Harmony"),
      reading("numeral", "Function", ["chord"]),
      reading("copy's numeral", "Function", ["copy"]),
      reading("cad", "Function", ["numeral"], cadentialSixFour),
    );
    const chordRows = { numeral: 0, "copy's numeral": 1 };

    it("keeps a less likely numeral in its chord's row, beneath which a cadential six-four lies", () => {
      const rows = rowsOf(
        withCopy,
        { numeral: [0, 1], cad: [0, 1], "copy's numeral": [0.5, 1, 0.5] },
        chordRows,
      );
      expect(rows["copy's numeral"]).toBe(1);
    });

    it("puts a cadential six-four likelier than its numeral above it", () => {
      const rows = rowsOf(
        withCopy,
        { numeral: [0, 1, 0.4], cad: [0, 1], "copy's numeral": [0.5, 1, 0.5] },
        chordRows,
      );
      expect(rows.cad).toBe(0);
    });
  });
});

describe("placedInLane, in the chords lane", () => {
  const chord = (id: string, label = id, leader?: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label,
    claim: "",
    ...(leader === undefined ? {} : { offeredBehind: leader }),
  });
  const shownOf = (
    hypothesis: Hypothesis,
    likelihood: number,
    emergedAt: number,
    more: Partial<Shown> = {},
  ): Shown => ({
    belief: {
      hypothesis,
      span: { start: 0, end: 1 },
      standing: "Live",
      likelihood,
      shortfall: undefined,
      fit: undefined,
      emergedAt,
    },
    isDerived: false,
    ...(hypothesis.offeredBehind === undefined
      ? {}
      : { beneath: hypothesis.offeredBehind }),
    ...more,
  });
  /** A passage in which the notes C and E sound throughout. */
  const passage: Analysis = {
    ...analysisOf(),
    notes: [
      { midi: 60, letter: "C" },
      { midi: 64, letter: "E" },
    ].map(({ midi, letter }, id) => ({
      id,
      midi,
      spelling: { letter, alter: 0 },
      onset: 0,
      end: 1,
      eventIndex: 0,
      lineId: id,
    })),
  };
  const rowOf = (shown: readonly Shown[], id: string) =>
    placedInLane(passage, 3, shown).find(
      (bar) => bar.belief.hypothesis.id === id,
    )?.row;
  const leader = shownOf(chord("leader", "C"), 1, 0);

  it("keeps a chord offered behind in its row when another offered behind the same chord emerges later", () => {
    const shown = [
      leader,
      shownOf(chord("later", "Am", "leader"), 0.5, 2),
      shownOf(chord("first", "Em", "leader"), 0.5, 1),
    ];
    expect(rowOf(shown, "first")).toBe(1);
  });

  it("puts a chord offered behind that begins earlier above one offered before it that begins later", () => {
    const first = shownOf(chord("first", "Em", "leader"), 0.5, 2);
    const shown = [
      leader,
      shownOf(chord("later", "Am", "leader"), 0.5, 1),
      { ...first, belief: { ...first.belief, span: { start: -0.25, end: 1 } } },
    ];
    expect(rowOf(shown, "first")).toBe(1);
  });

  it("puts the chord the way of hearing takes above an equally likely chord it does not", () => {
    const shown = [
      shownOf(chord("first"), 1, 0, { isTaken: false }),
      shownOf(chord("leader"), 1, 1, { isTaken: true }),
    ];
    expect(rowOf(shown, "leader")).toBe(0);
  });

  it("puts a chord heard in the notes as struck above an equally likely chord offered behind a chord not drawn", () => {
    const shown = [
      shownOf(chord("copy", "Em", "absent"), 0.5, 1),
      shownOf(chord("rival", "Am"), 0.5, 2),
    ];
    expect(rowOf(shown, "rival")).toBe(0);
  });

  it("keeps a chord offered behind in the row beneath its chord when a likelier chord heard in the notes as struck overlaps it", () => {
    const shown = [
      leader,
      shownOf(chord("copy", "Em", "leader"), 0.5, 1),
      shownOf(chord("rival", "Am"), 0.6, 2),
    ];
    expect(rowOf(shown, "copy")).toBe(1);
  });

  it("puts a chord offered behind whose root sounds above one whose root is only implied", () => {
    const shown = [
      leader,
      shownOf(chord("implied", "A", "leader"), 0.5, 1),
      shownOf(chord("sounding", "E", "leader"), 0.5, 2),
    ];
    expect(rowOf(shown, "sounding")).toBe(1);
  });

  it("puts a chord offered behind whose chord a row above already shows beneath one whose chord it does not", () => {
    const shown = [
      leader,
      shownOf(chord("repeat", "C/G", "leader"), 0.5, 1),
      shownOf(chord("other", "Em", "leader"), 0.5, 2),
    ];
    expect(rowOf(shown, "other")).toBe(1);
  });

  it("puts a tail of the chord offered behind directly beneath it", () => {
    const shown = [
      leader,
      shownOf(chord("copy", "Em", "leader"), 0.5, 1),
      shownOf(chord("tail", "C/G", "leader"), 0.5, 2, { isTail: true }),
    ];
    expect(rowOf(shown, "tail")).toBe(1);
  });

  describe("for a bracket over two chords heard one after another, as likely", () => {
    const over = (shown: Shown, start: number, end: number): Shown => ({
      ...shown,
      belief: { ...shown.belief, span: { start, end } },
    });
    const first = over(shownOf(chord("Am"), 1, 0), 0, 0.5);
    const second = over(shownOf(chord("C"), 1, 1), 0.5, 1);
    const rest = [
      over(shownOf(chord("E", "E", "Am"), 0.5, 10), 0, 0.5),
      over(shownOf(chord("Em", "Em", "C"), 0.5, 2), 0.5, 1),
      shownOf(chord("Am–C"), 1, 9, { takesIn: ["Am", "C"] }),
    ];

    it("draws it in the same row whichever order the chords come in", () => {
      expect(rowOf([second, first, ...rest], "Am–C")).toBe(
        rowOf([first, second, ...rest], "Am–C"),
      );
    });
  });
});
