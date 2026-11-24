import { describe, expect, it } from "vitest";
import {
  type Analysis,
  type Hypothesis,
  type Layer,
  rankingsAt,
  type Segment,
  type Span,
} from "#state/harmonicAnalysis/analysis.ts";
import { emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  cadentialSixFourPassageForTest,
  numeralForTest,
  progressionForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { rankedInterpretationsAt } from "#state/harmonicAnalysis/rankedInterpretations.ts";

const analysis = engineClementiSonatina();
const mostLikely = (eventIndex: number) =>
  rankedInterpretationsAt(analysis, eventIndex)?.[0]?.memberIds ?? new Set();
const alternative = (eventIndex: number, rootId: string) =>
  rankedInterpretationsAt(analysis, eventIndex)?.find(
    (each) => each.root?.hypothesis.id === rootId,
  )?.memberIds ?? new Set();

/** Event 18 is the downbeat of measure 4, event 35 the F♯ of measure 6, and event 41 the third beat of measure 7. */
describe("rankedInterpretationsAt on the opening of Clementi's Sonatina", () => {
  it("takes the chords of the best path into the most likely interpretation", () => {
    expect(mostLikely(20).has("chord:18:G")).toBe(true);
  });

  it("leaves out chords off the best path", () => {
    expect(mostLikely(20).has("chord:0:C")).toBe(false);
  });

  it("takes a numeral whose chord and key are on the best paths where it lies", () => {
    expect(mostLikely(52).has("numeral:chord:41-43:G:C")).toBe(true);
  });

  it("takes a numeral into the alternative of the key it rests on at that note, though it comes to rest on a later one", () => {
    expect(alternative(4, "key:0:F").has("numeral:chord:0:C:F")).toBe(true);
  });

  it("leaves out a numeral in a key off the best path of keys", () => {
    expect(mostLikely(52).has("numeral:chord:41-43:G:G")).toBe(false);
  });

  it("takes a passing tone that rests on a chord of the best path", () => {
    expect(mostLikely(20).has("melody:15:Passing")).toBe(true);
  });

  it("lists the alternatives least far behind first", () => {
    const shortfalls = (
      rankingsAt(analysis, 52)?.Harmony?.alternatives ?? []
    ).map((each) => each.shortfall);
    expect(shortfalls).toEqual([...shortfalls].sort((a, b) => a - b));
  });

  it("gives nothing for an analysis without rankings", () => {
    expect(
      rankedInterpretationsAt(
        {
          ...analysis,
          record: undefined,
          events: [{ onset: 0, heard: "", revisions: [] }],
        },
        0,
      ),
    ).toBeUndefined();
  });

  /**
   * Hearings reviewed by ear in this project, with no source found for them.
   * A test that a reading is offered stays hard. A test that a reading is preferred, or that another is absent, gives way to a change backed by a source that speaks to this place.
   */
  describe("reviewed by ear", () => {
    it("takes the perfect authentic cadence in G major, whose dominant leads into its tonic, into the alternative of G major", () => {
      expect(
        alternative(52, "key:0:G").has(
          "cadence:numeral:chord:45:G:G:Authentic",
        ),
      ).toBe(true);
    });
  });
});

/**
 * A passage of two chords in which the key changes at the second chord. Each chord has a numeral in each key,
 * and the two numerals of a chord are rivals.
 */
describe("rankedInterpretationsAt where the key changes at a chord", () => {
  const reading = (
    id: string,
    layer: Layer,
    links: Partial<Hypothesis> = {},
  ): Hypothesis => ({ id, layer, label: id, claim: "", ...links });
  const numeral = (key: string, chord: string) =>
    reading(`${chord} in ${key}`, "Function", {
      dependsOn: [chord, key],
      rivals: [`${chord} in ${key === "old" ? "new" : "old"}`],
    });
  const first: Span = { start: 0, end: 0.25 };
  const second: Span = { start: 0.25, end: undefined };
  const spans = {
    old: first,
    new: second,
    opening: first,
    arrival: second,
    "opening in old": first,
    "opening in new": first,
    "arrival in old": second,
    "arrival in new": second,
  };
  const path = (...ids: readonly string[]): readonly Segment[] =>
    ids.map((id, index) => ({ id, from: index, to: index + 1 }));
  const analysis: Analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 0.5,
    hypotheses: [
      reading("old", "Key"),
      reading("new", "Key"),
      reading("opening", "Harmony"),
      reading("arrival", "Harmony"),
      numeral("old", "opening"),
      numeral("new", "opening"),
      numeral("old", "arrival"),
      numeral("new", "arrival"),
    ],
    events: [
      heard(0, ""),
      {
        ...heard(
          0.25,
          "",
          ...Object.entries(spans).map(([id, span]) => ({
            ...emerged(id, span),
            standing: "Live" as const,
          })),
        ),
        likelihoods: new Map(Object.keys(spans).map((id) => [id, 1])),
        rankings: {
          Key: { best: path("old", "new"), alternatives: [], margin: 1 },
          Harmony: {
            best: path("opening", "arrival"),
            alternatives: [],
            margin: 1,
          },
        },
      },
    ],
  };
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes the numeral of the chord in the key that begins there", () => {
    expect(members.has("arrival in new")).toBe(true);
  });

  it("leaves out the numeral of the chord in the key that ended there", () => {
    expect(members.has("arrival in old")).toBe(false);
  });

  it("takes the numeral of the earlier chord in the key that held then", () => {
    expect(members.has("opening in old")).toBe(true);
  });
});

/**
 * A passage of three chords in which the key changes at the second chord and comes back at the third,
 * so that the best path of keys takes the first key twice. Each chord has a numeral in the first key.
 */
describe("rankedInterpretationsAt where the key comes back", () => {
  const reading = (
    id: string,
    layer: Layer,
    links: Partial<Hypothesis> = {},
  ): Hypothesis => ({ id, layer, label: id, claim: "", ...links });
  const spans: Readonly<Record<string, Span>> = {
    home: { start: 0, end: undefined },
    away: { start: 0.25, end: 0.5 },
    opening: { start: 0, end: 0.25 },
    middle: { start: 0.25, end: 0.5 },
    closing: { start: 0.5, end: undefined },
    "opening in home": { start: 0, end: 0.25 },
    "closing in home": { start: 0.5, end: undefined },
  };
  const analysis: Analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 0.75,
    hypotheses: [
      reading("home", "Key"),
      reading("away", "Key"),
      reading("opening", "Harmony"),
      reading("middle", "Harmony"),
      reading("closing", "Harmony"),
      reading("opening in home", "Function", {
        dependsOn: ["opening", "home"],
      }),
      reading("closing in home", "Function", {
        dependsOn: ["closing", "home"],
      }),
    ],
    events: [
      heard(0, ""),
      heard(0.25, ""),
      {
        ...heard(
          0.5,
          "",
          ...Object.entries(spans).map(([id, span]) => ({
            ...emerged(id, span),
            standing: "Live" as const,
          })),
        ),
        likelihoods: new Map(Object.keys(spans).map((id) => [id, 1])),
        rankings: {
          Key: {
            best: [
              { id: "home", from: 0, to: 1 },
              { id: "away", from: 1, to: 2 },
              { id: "home", from: 2, to: 3 },
            ],
            alternatives: [],
            margin: 1,
          },
          Harmony: {
            best: [
              { id: "opening", from: 0, to: 1 },
              { id: "middle", from: 1, to: 2 },
              { id: "closing", from: 2, to: 3 },
            ],
            alternatives: [],
            margin: 1,
          },
        },
      },
    ],
  };

  it("takes the numeral of the first chord in the key the best path comes back to", () => {
    expect(
      rankedInterpretationsAt(analysis, 2)?.[0]?.memberIds.has(
        "opening in home",
      ),
    ).toBe(true);
  });
});

const early: Span = { start: 0, end: 0.5 };
const late: Span = { start: 0.5, end: undefined };

/**
 * A written passage of the given readings, all live after its second event, at the second of two chords, "early" and "late".
 * The key "key" holds throughout, and the best paths take the chords and readings given.
 */
function twoChordPassage(
  hypotheses: readonly Hypothesis[],
  spans: Readonly<Record<string, Span>>,
  likelihoods: Readonly<Record<string, number>>,
  chords: readonly [string, string],
): Analysis {
  const allSpans = { key: { start: 0, end: undefined }, ...spans };
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    hypotheses: [readingOf("key", "Key"), ...hypotheses],
    events: [
      heard(0, ""),
      {
        ...heard(
          0.5,
          "",
          ...Object.entries(allSpans).map(([id, span]) => ({
            ...emerged(id, span),
            standing: "Live" as const,
          })),
        ),
        likelihoods: new Map(
          Object.keys(allSpans).map((id) => [id, likelihoods[id] ?? 1]),
        ),
        rankings: {
          Key: {
            best: [{ id: "key", from: 0, to: 2 }],
            alternatives: [],
            margin: 1,
          },
          Harmony: {
            best: [
              { id: chords[0], from: 0, to: 1 },
              { id: chords[1], from: 1, to: 2 },
            ],
            alternatives: [],
            margin: 1,
          },
        },
      },
    ],
  };
}

function readingOf(
  id: string,
  layer: Layer,
  links: Partial<Hypothesis> = {},
): Hypothesis {
  return { id, layer, label: id, claim: "", ...links };
}

function numeralOf(
  id: string,
  chord: string,
  rivals: readonly string[] = [],
): Hypothesis {
  return readingOf(id, "Function", { dependsOn: [chord, "key"], rivals });
}

/**
 * Two chords, each with a numeral in the key. The two numerals were found competing while the first chord's span still reached into the second,
 * and another numeral of the second chord competes with its numeral over the same music.
 */
describe("rankedInterpretationsAt with rivals whose spans have come apart", () => {
  const analysis = twoChordPassage(
    [
      readingOf("early", "Harmony"),
      readingOf("late", "Harmony"),
      numeralOf("early numeral", "early", ["late numeral"]),
      numeralOf("late numeral", "late", ["late other"]),
      numeralOf("late other", "late"),
    ],
    {
      early,
      late,
      "early numeral": early,
      "late numeral": late,
      "late other": late,
    },
    { "late numeral": 0.9, "late other": 0.8 },
    ["early", "late"],
  );
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes a reading whose rival among the members no longer reaches it", () => {
    expect(members.has("late numeral")).toBe(true);
  });

  it("leaves out a rival of a member over the same music", () => {
    expect(members.has("late other")).toBe(false);
  });
});

/**
 * A cadential six-four over the first chord, resolved over the second by a V and a V⁷, which are rival readings of it.
 * The best path of chords takes the V's chord, and the engine held the hypotheses of `cadentialSixFourPassageForTest`.
 */
describe("rankedInterpretationsAt for a cadential six-four with rival resolutions", () => {
  const held = new Map(
    cadentialSixFourPassageForTest().map((each) => [each.id, each]),
  );
  const snapshot = { hypotheses: held } as unknown as Snapshot;
  const analysis: Analysis = {
    ...twoChordPassage(
      [
        readingOf("six-four-chord", "Harmony"),
        readingOf("dominant-chord", "Harmony"),
        readingOf("dominant-seventh-chord", "Harmony"),
        numeralOf("six-four", "six-four-chord"),
        numeralOf("dominant", "dominant-chord", ["dominant-seventh"]),
        numeralOf("dominant-seventh", "dominant-seventh-chord"),
        readingOf("cadential", "Function", {
          dependsOn: ["six-four", "dominant", "dominant-seventh"],
        }),
      ],
      {
        "six-four-chord": early,
        "dominant-chord": late,
        "dominant-seventh-chord": late,
        "six-four": early,
        dominant: late,
        "dominant-seventh": late,
        cadential: { start: 0, end: undefined },
      },
      {},
      ["six-four-chord", "dominant-chord"],
    ),
    snapshots: [snapshot, snapshot],
  };
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes the six-four with the one resolution the interpretation takes", () => {
    expect(members.has("cadential")).toBe(true);
  });
});

/** The analysis with the fits given set on the revisions of its last event. */
function withFits(
  analysis: Analysis,
  fits: Readonly<Record<string, number>>,
): Analysis {
  const events = analysis.events.map((event, index) =>
    index < analysis.events.length - 1
      ? event
      : {
          ...event,
          revisions: event.revisions.map((revision) => ({
            ...revision,
            fit: fits[revision.hypothesisId],
          })),
        },
  );
  return { ...analysis, events };
}

/**
 * Two rival groupings of the music, equally likely. The one that fits its pattern better rests on a numeral of the second chord,
 * which the interpretation takes only through what it rests on, and the other rests on the second chord alone.
 */
describe("rankedInterpretationsAt with a rival whose ground is taken late", () => {
  const whole: Span = { start: 0, end: undefined };
  const analysis = withFits(
    twoChordPassage(
      [
        readingOf("early", "Harmony"),
        readingOf("late", "Harmony"),
        numeralOf("late numeral", "late"),
        readingOf("better", "Phrase", {
          dependsOn: ["late numeral"],
          rivals: ["worse"],
        }),
        readingOf("worse", "Phrase", { dependsOn: ["late"] }),
      ],
      { early, late, "late numeral": late, better: whole, worse: whole },
      {},
      ["early", "late"],
    ),
    { better: 1, worse: 0.5 },
  );
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes the reading that fits better", () => {
    expect(members.has("better")).toBe(true);
  });
});

/** A harmony held over the first chord until the second, which rests on both chords and ends where the second begins. */
describe("rankedInterpretationsAt for a harmony held until a chord", () => {
  const analysis = twoChordPassage(
    [
      readingOf("early", "Harmony"),
      readingOf("late", "Harmony"),
      readingOf("held", "Harmony", { dependsOn: ["early", "late"] }),
    ],
    { early, late, held: early },
    {},
    ["early", "late"],
  );
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes the held harmony", () => {
    expect(members.has("held")).toBe(true);
  });
});

/**
 * A tonic and a dominant over the first chord, then the second chord, which the best path takes, and a rival reading of it as a tonic,
 * which it does not. The engine heard a progression from the tonic through the dominant to that tonic, proposed with it at the second event.
 */
describe("rankedInterpretationsAt for a progression whose newest numeral is not taken yet", () => {
  const firstHalf: Span = { start: 0, end: 0.25 };
  const secondHalf: Span = { start: 0.25, end: 0.5 };
  const held = [
    numeralForTest("tonic", [0, 1]),
    { ...numeralForTest("dominant", [1, 2]), harmonicFunction: "Dominant" },
    numeralForTest("arrival", [2, undefined]),
    progressionForTest(
      "progression",
      [0, undefined],
      ["tonic", "dominant", "arrival"],
    ),
  ] as const;
  const snapshot = {
    hypotheses: new Map(held.map((each) => [each.id, each])),
  } as unknown as Snapshot;
  const analysis: Analysis = {
    ...twoChordPassage(
      [
        readingOf("early", "Harmony"),
        readingOf("late", "Harmony"),
        readingOf("late other", "Harmony", { rivals: ["late"] }),
        numeralOf("tonic", "early"),
        numeralOf("dominant", "early"),
        numeralOf("arrival", "late other"),
        readingOf("progression", "Phrase", {
          dependsOn: ["tonic", "dominant", "arrival"],
        }),
      ],
      {
        early,
        late,
        "late other": late,
        tonic: firstHalf,
        dominant: secondHalf,
        arrival: late,
        progression: { start: 0, end: undefined },
      },
      {},
      ["early", "late"],
    ),
    snapshots: [snapshot, snapshot],
  };
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes the progression as heard up to its dominant", () => {
    expect(members.has("progression")).toBe(true);
  });
});

/** Two rival groupings of the music, equally likely and fitting alike, one begun at each chord, the later one proposed first. */
describe("rankedInterpretationsAt with equally likely rivals", () => {
  const analysis = twoChordPassage(
    [
      readingOf("early", "Harmony"),
      readingOf("late", "Harmony"),
      readingOf("from late", "Phrase", {
        dependsOn: ["late"],
        rivals: ["from early"],
      }),
      readingOf("from early", "Phrase", { dependsOn: ["early"] }),
    ],
    {
      early,
      late,
      "from late": late,
      "from early": { start: 0, end: undefined },
    },
    {},
    ["early", "late"],
  );
  const members =
    rankedInterpretationsAt(analysis, 1)?.[0]?.memberIds ?? new Set();

  it("takes the one begun first", () => {
    expect(members.has("from early")).toBe(true);
  });
});
