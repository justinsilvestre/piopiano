import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import type { Detour } from "#state/harmonicAnalysis/detour.ts";
import {
  bassForTest,
  cadentialSixFourForTest,
  cadentialSixFourPassageForTest,
  chordForTest,
  keyForTest,
  numeralForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  SuccessionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  likelihoodBehind,
  likelihoodsAmong,
} from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import {
  cadencedGroup,
  evadedCadence,
  halfCadence,
  invertedImperfectAuthenticCadence,
  perfectAuthenticCadence,
  phrase,
  plagalCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { pedalSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { majorKey } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";

const noDetour: Detour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/** A hypothesis of a layer that is not ranked, which needs everything it rests on. */
const needingAll = (
  id: string,
  restsOn: readonly string[],
): SuccessionHypothesis => ({
  kind: "Succession",
  id,
  layer: "Harmony",
  label: "",
  claim: "",
  pattern: majorKey,
  start: 0,
  end: undefined,
  status: "Open",
  fit: 1,
  restsOn,
  reasons: [],
});

/** Keys ranked with one on the best path, one 4 behind it, and one 12 behind it, where a key may fall 8 behind. */
const keys: Ranking = {
  best: [{ id: "key-best", from: 0, to: 1 }],
  alternatives: [
    { id: "key-behind", shortfall: 4, detour: noDetour },
    { id: "key-far-behind", shortfall: 12, detour: noDetour },
  ],
  margin: 8,
};

const basses: Ranking = {
  best: [{ id: "bass-best", from: 0, to: 1 }],
  alternatives: [{ id: "bass-behind", shortfall: 1, detour: noDetour }],
  margin: 2,
};

const likelihoodOf = (id: string, ...others: readonly Hypothesis[]) => {
  const hypotheses = [
    keyForTest("key-best", [0, undefined]),
    keyForTest("key-behind", [0, undefined]),
    keyForTest("key-far-behind", [0, undefined]),
    bassForTest("bass-best", [0, undefined]),
    bassForTest("bass-behind", [0, undefined]),
    ...others,
  ];
  return likelihoodsAmong(new Map(hypotheses.map((each) => [each.id, each])), {
    Key: keys,
    Bass: basses,
  }).get(id);
};

describe("likelihoodsAmong", () => {
  it("finds a hypothesis on the best path of its layer as likely as any", () => {
    expect(likelihoodOf("key-best")).toBe(1);
  });

  it("finds a key four behind half as likely", () => {
    expect(likelihoodOf("key-behind")).toBe(0.5);
  });

  it("finds a key twelve behind, past its margin, an eighth as likely", () => {
    expect(likelihoodOf("key-far-behind")).toBe(0.13);
  });

  it("leaves out a hypothesis that is not live", () => {
    expect(
      likelihoodOf("unlikely", {
        ...keyForTest("unlikely", [0, undefined]),
        status: "Unlikely",
      }),
    ).toBeUndefined();
  });

  it("finds a hypothesis that needs all it rests on as likely as the least likely of them", () => {
    expect(
      likelihoodOf(
        "succession",
        needingAll("succession", ["key-best", "key-behind"]),
      ),
    ).toBe(0.5);
  });

  it("finds a hypothesis that needs any one of what it rests on as likely as the likeliest of them", () => {
    expect(
      likelihoodOf(
        "chord",
        chordForTest("chord", [0, undefined], ["bass-best", "bass-behind"]),
      ),
    ).toBe(1);
  });

  it("gives no likelihood to a hypothesis that needs something no longer live", () => {
    const unlikely: Hypothesis = {
      ...keyForTest("unlikely", [0, undefined]),
      status: "Unlikely",
    };
    expect(
      likelihoodOf(
        "succession",
        unlikely,
        needingAll("succession", ["key-best", "unlikely"]),
      ),
    ).toBe(0);
  });

  it("finds a hypothesis that rests on nothing as likely as any", () => {
    expect(likelihoodOf("succession", needingAll("succession", []))).toBe(1);
  });

  it("finds a hypothesis only suggested by what it rests on as likely as any", () => {
    expect(
      likelihoodOf(
        "suggested",
        keyForTest("suggested", [0, undefined], ["key-far-behind"]),
      ),
    ).toBe(1);
  });

  it("follows what a hypothesis rests on through the hypotheses between", () => {
    expect(
      likelihoodOf(
        "outer",
        needingAll("inner", ["key-behind"]),
        needingAll("outer", ["inner"]),
      ),
    ).toBe(0.5);
  });
});

describe("likelihoodBehind", () => {
  it("gives a likelihood in hundredths", () => {
    expect(likelihoodBehind(1, "Key")).toBe(0.84);
  });

  it("halves a chord's likelihood with each step it falls behind", () => {
    expect(
      [0, 1, 2, 3].map((shortfall) => likelihoodBehind(shortfall, "Chord")),
    ).toEqual([1, 0.5, 0.25, 0.13]);
  });

  it("halves a key's likelihood with each four it falls behind", () => {
    expect(
      [0, 4, 8].map((shortfall) => likelihoodBehind(shortfall, "Key")),
    ).toEqual([1, 0.5, 0.25]);
  });

  it("keeps a chord nearly as likely up to half a step behind, and less likely up to 1.3 behind, as the screen's words had it", () => {
    expect(
      [0.5, 0.55, 1.3, 1.4].map((shortfall) =>
        likelihoodBehind(shortfall, "Chord"),
      ),
    ).toEqual([0.71, 0.68, 0.41, 0.38]);
  });

  it("keeps a key nearly as likely up to 2 behind, and less likely up to 5.2 behind, as the screen's words have it", () => {
    expect(
      [2, 2.4, 5.2, 5.5].map((shortfall) => likelihoodBehind(shortfall, "Key")),
    ).toEqual([0.71, 0.66, 0.41, 0.39]);
  });
});

describe("likelihoodsAmong, for a cadential six-four with two rival resolutions", () => {
  const chords: Ranking = {
    best: [
      { id: "six-four-chord", from: 0, to: 2 },
      { id: "dominant-chord", from: 2, to: 4 },
    ],
    alternatives: [
      { id: "dominant-seventh-chord", shortfall: 1, detour: noDetour },
    ],
    margin: 2,
  };
  const passageKeys: Ranking = {
    best: [{ id: "key", from: 0, to: 4 }],
    alternatives: [],
    margin: 8,
  };
  const likelihoods = likelihoodsAmong(
    new Map(cadentialSixFourPassageForTest().map((each) => [each.id, each])),
    { Chord: chords, Key: passageKeys },
  );

  it("finds it as likely as its likelier resolution", () => {
    expect(likelihoods.get("cadential")).toBe(1);
  });
});

describe("likelihoodsAmong, given likelihoods kept", () => {
  const hypotheses = new Map<string, Hypothesis>([
    ["key-best", keyForTest("key-best", [0, undefined])],
    ["kept", keyForTest("kept", [0, 4])],
    ["resting", needingAll("resting", ["kept"])],
  ]);
  const kept = new Map([["kept", 0.3]]);
  const likelihoods = likelihoodsAmong(
    hypotheses,
    { Key: keys },
    undefined,
    kept,
  );

  it("gives a kept hypothesis its kept likelihood", () => {
    expect(likelihoods.get("kept")).toBe(0.3);
  });

  it("gives a hypothesis resting on it no more", () => {
    expect(likelihoods.get("resting")).toBe(0.3);
  });
});

describe("likelihoodsAmong, for an authentic cadence", () => {
  const cadence = {
    ...needingAll("cadence", []),
    kind: "Cadence",
    cadence: "Authentic",
  } as unknown as Hypothesis;
  const phraseEnding = (status: Hypothesis["status"]) =>
    ({
      ...needingAll("phrase", ["cadence"]),
      kind: "Phrase",
      pattern: phrase,
      status,
      cadenceIds: ["cadence"],
    }) as unknown as Hypothesis;
  const phrases: Ranking = {
    best: [],
    alternatives: [{ id: "phrase", shortfall: 1, detour: noDetour }],
    margin: 2,
  };
  const cadenceLikelihoodWith = (...others: readonly Hypothesis[]) =>
    likelihoodsAmong(
      new Map([cadence, ...others].map((each) => [each.id, each])),
      { Phrase: phrases },
    ).get("cadence");

  it("finds it as likely as the likeliest live phrase ending with it", () => {
    expect(cadenceLikelihoodWith(phraseEnding("Open"))).toBe(0.5);
  });

  it("finds it as likely as a likelier cadenced group closed by it", () => {
    const group = {
      ...needingAll("group", ["cadence", "phrase"]),
      kind: "CadencedGroup",
      pattern: cadencedGroup,
      cadenceIds: ["cadence"],
    } as unknown as Hypothesis;
    expect(
      likelihoodsAmong(
        new Map(
          [cadence, phraseEnding("Open"), group].map((each) => [each.id, each]),
        ),
        {
          Phrase: phrases,
          CadencedGroup: {
            best: [{ id: "group", from: 0, to: 8 }],
            alternatives: [],
            margin: 2,
          },
        },
      ).get("cadence"),
    ).toBe(1);
  });

  it("finds it a halving less likely than the least likely phrase kept where no phrase the ranking set aside ends with it", () => {
    expect(cadenceLikelihoodWith(phraseEnding("Unlikely"))).toBe(
      likelihoodBehind(3, "Phrase"),
    );
  });

  it("finds it as likely as a phrase as far behind as the nearest phrase ending with it was when the ranking set it aside", () => {
    expect(
      cadenceLikelihoodWith({
        ...phraseEnding("Unlikely"),
        shortfallSetAside: 2.5,
      } as Hypothesis),
    ).toBe(likelihoodBehind(2.5, "Phrase"));
  });
});

describe("likelihoodsAmong, for a cadence that closes a cadenced group on the best path", () => {
  const ROOT = 0;
  const FIRST_INVERSION = 1;
  const groupsRanked: Ranking = {
    best: [{ id: "group", from: 0, to: 8 }],
    alternatives: [],
    margin: 2,
  };
  const likelihoodOfCadence = (
    kind: Readonly<{ cadence: string; pattern: Hypothesis["pattern"] }>,
    goalBassMember: number,
  ) => {
    const goal = {
      ...numeralForTest("goal", [4, undefined]),
      bassMember: goalBassMember,
    };
    const cadence = {
      ...needingAll("cadence", ["goal"]),
      kind: "Cadence",
      ...kind,
    } as unknown as Hypothesis;
    const group = {
      ...needingAll("group", ["cadence"]),
      kind: "CadencedGroup",
      pattern: cadencedGroup,
      cadenceIds: ["cadence"],
    } as unknown as Hypothesis;
    return likelihoodsAmong(
      new Map([goal, cadence, group].map((each) => [each.id, each])),
      { CadencedGroup: groupsRanked },
    ).get("cadence");
  };

  it("finds a perfect authentic cadence as likely as any", () => {
    expect(
      likelihoodOfCadence(
        { cadence: "Authentic", pattern: perfectAuthenticCadence },
        ROOT,
      ),
    ).toBe(1);
  });

  it("finds an inverted imperfect authentic cadence no likelier than a half", () => {
    expect(
      likelihoodOfCadence(
        { cadence: "Authentic", pattern: invertedImperfectAuthenticCadence },
        FIRST_INVERSION,
      ),
    ).toBe(0.5);
  });

  it("finds a plagal cadence no likelier than a half", () => {
    expect(
      likelihoodOfCadence({ cadence: "Plagal", pattern: plagalCadence }, ROOT),
    ).toBe(0.5);
  });

  it("finds a half cadence on an inverted V no likelier than a half", () => {
    expect(
      likelihoodOfCadence(
        { cadence: "Half", pattern: halfCadence },
        FIRST_INVERSION,
      ),
    ).toBe(0.5);
  });

  it("finds a half cadence on V in root position as likely as any", () => {
    expect(
      likelihoodOfCadence({ cadence: "Half", pattern: halfCadence }, ROOT),
    ).toBe(1);
  });
});

describe("likelihoodsAmong, for an evaded cadence", () => {
  const TONIC: Numeral = { kind: "Diatonic", degree: 1, text: "I" };
  const SUPERTONIC: Numeral = { kind: "Diatonic", degree: 2, text: "ii⁶" };
  const DOMINANT: Numeral = { kind: "Diatonic", degree: 5, text: "V" };
  type Before = Readonly<{ numeral: Numeral; bassMember: number }>;
  /** A chord before V, two events long, ending at the given event. */
  const chordBefore = ({ numeral, bassMember }: Before, end: number) => [
    {
      ...chordForTest(`chord-${end}`, [end - 2, end]),
      chord: numeral.degree === 2 ? chord("D", "Minor") : chord("C"),
    },
    {
      ...numeralForTest(
        `numeral-${end}`,
        [end - 2, end],
        [`chord-${end}`, "key"],
      ),
      numeral,
      bassMember,
    },
  ];
  /** The passage: the chords given, two events each, then V from event 4 to 6, I⁶ from 6, and the evaded cadence from V to I⁶. */
  const likelihoodOfEvasion = (
    earlier: Before,
    before: Before,
    ...others: readonly Hypothesis[]
  ) => {
    const hypotheses: readonly Hypothesis[] = [
      keyForTest("key", [0, undefined]),
      ...chordBefore(earlier, 2),
      ...chordBefore(before, 4),
      { ...chordForTest("dominant-chord", [4, 6]), chord: chord("G") },
      chordForTest("goal-chord", [6, undefined]),
      {
        ...numeralForTest("dominant", [4, 6], ["dominant-chord", "key"]),
        numeral: DOMINANT,
      },
      {
        ...numeralForTest("goal", [6, undefined], ["goal-chord", "key"]),
        bassMember: 1,
      },
      {
        ...needingAll("cadence", ["dominant", "goal"]),
        kind: "Cadence",
        cadence: "Evaded",
        pattern: evadedCadence,
      } as unknown as Hypothesis,
      ...others,
    ];
    return likelihoodsAmong(
      new Map(hypotheses.map((each) => [each.id, each])),
      {},
    ).get("cadence");
  };
  const tonic = { numeral: TONIC, bassMember: 0 };

  it("finds it no likelier than a half where V follows the tonic", () => {
    expect(likelihoodOfEvasion(tonic, tonic)).toBe(0.5);
  });

  it("finds it as likely as any where V follows a pre-dominant", () => {
    expect(
      likelihoodOfEvasion(tonic, { numeral: SUPERTONIC, bassMember: 1 }),
    ).toBe(1);
  });

  it("finds it no likelier than a half where the pre-dominant before V is only offered behind the tonic", () => {
    const behind: readonly Hypothesis[] = [
      {
        ...chordForTest("behind-4", [2, 4]),
        chord: chord("D", "Minor"),
        behind: { leaderId: "chord-4", rule: "test" },
      },
      {
        ...numeralForTest("numeral-behind-4", [2, 4], ["behind-4", "key"]),
        numeral: SUPERTONIC,
        bassMember: 1,
      },
    ];
    expect(likelihoodOfEvasion(tonic, tonic, ...behind)).toBe(0.5);
  });

  it("finds it as likely as any where V follows the tonic six-four", () => {
    expect(likelihoodOfEvasion(tonic, { numeral: TONIC, bassMember: 2 })).toBe(
      1,
    );
  });

  it("finds it as likely as any where a cadential six-four embellishes its V", () => {
    expect(
      likelihoodOfEvasion(
        tonic,
        tonic,
        cadentialSixFourForTest("cadential", [4, 6], ["dominant"]),
      ),
    ).toBe(1);
  });

  it("finds it no likelier than a half where its cadential six-four is only offered behind another chord", () => {
    const behind: readonly Hypothesis[] = [
      {
        ...chordForTest("behind-six-four", [2, 4]),
        chord: chord("C"),
        behind: { leaderId: "chord-4", rule: "test" },
      },
      {
        ...numeralForTest("six-four", [2, 4], ["behind-six-four", "key"]),
        bassMember: 2,
      },
      cadentialSixFourForTest("cadential", [2, 6], ["six-four", "dominant"]),
    ];
    expect(likelihoodOfEvasion(tonic, tonic, ...behind)).toBe(0.5);
  });

  it("finds it as likely as any where the dominant harmony began earlier, after a pre-dominant", () => {
    expect(
      likelihoodOfEvasion(
        { numeral: SUPERTONIC, bassMember: 1 },
        { numeral: DOMINANT, bassMember: 0 },
      ),
    ).toBe(1);
  });

  it("finds it no likelier than a half where the dominant harmony began earlier, after the tonic", () => {
    expect(
      likelihoodOfEvasion(tonic, { numeral: DOMINANT, bassMember: 0 }),
    ).toBe(0.5);
  });

  describe("where a chord offered behind the chord before V reads it otherwise", () => {
    /** The chord before V, from event 2 to 4, read again behind itself as the numeral given over the chord given. */
    const readingBehind = (
      { numeral, bassMember }: Before,
      behindChord = chord("C"),
    ) => [
      {
        ...chordForTest("chord-behind", [2, 4]),
        chord: behindChord,
        behind: { leaderId: "chord-4", rule: "test" },
      },
      {
        ...numeralForTest("numeral-behind", [2, 4], ["chord-behind", "key"]),
        numeral,
        bassMember,
      },
    ];
    const tonicSixFour = { numeral: TONIC, bassMember: 2 };

    it("finds it no likelier than a half where only that reading's cadential six-four embellishes its V", () => {
      expect(
        likelihoodOfEvasion(
          tonic,
          tonic,
          ...readingBehind(tonicSixFour),
          cadentialSixFourForTest(
            "cadential",
            [2, 6],
            ["numeral-behind", "dominant"],
          ),
        ),
      ).toBe(0.5);
    });

    it("finds it as likely as any where the chord before's own cadential six-four embellishes its V", () => {
      expect(
        likelihoodOfEvasion(
          tonic,
          tonicSixFour,
          ...readingBehind(tonicSixFour),
          cadentialSixFourForTest(
            "cadential",
            [2, 6],
            ["numeral-4", "numeral-behind", "dominant"],
          ),
        ),
      ).toBe(1);
    });

    it("finds it no likelier than a half where only that reading is a pre-dominant", () => {
      expect(
        likelihoodOfEvasion(
          tonic,
          tonic,
          ...readingBehind(
            { numeral: SUPERTONIC, bassMember: 1 },
            chord("D", "Minor"),
          ),
        ),
      ).toBe(0.5);
    });
  });
});

describe("likelihoodsAmong, for a half cadence that closes a cadenced group on the best path", () => {
  type Before = Readonly<{ numeral: Numeral; bassMember: number }>;
  const TONIC_SIX_FOUR: Before = {
    numeral: { kind: "Diatonic", degree: 1, text: "I⁶₄" },
    bassMember: 2,
  };
  const SUPERTONIC: Before = {
    numeral: { kind: "Diatonic", degree: 2, text: "ii⁶" },
    bassMember: 1,
  };
  const DOMINANT: Before = {
    numeral: { kind: "Diatonic", degree: 5, text: "V" },
    bassMember: 0,
  };
  const chordOf = ({ numeral }: Before) =>
    numeral.degree === 5
      ? chord("G")
      : numeral.degree === 2
        ? chord("D", "Minor")
        : chord("C");
  /** The chord from event 2 to 4, just before the V, with a numeral for each reading given. */
  const chordBefore = (...readings: readonly Before[]) => [
    {
      ...chordForTest("chord-before", [2, 4]),
      chord: chordOf(readings[0] ?? DOMINANT),
    },
    ...readings.map((reading, index) => ({
      ...numeralForTest(
        `numeral-before-${index}`,
        [2, 4],
        ["chord-before", "key"],
      ),
      ...reading,
    })),
  ];
  /** The passage: V from event 0 to 2, the hypotheses given, then V from event 4, where the half cadence closes the group on the best path. */
  const likelihoodOfHalfCadence = (...others: readonly Hypothesis[]) => {
    const hypotheses: readonly Hypothesis[] = [
      keyForTest("key", [0, undefined]),
      { ...chordForTest("first-dominant-chord", [0, 2]), chord: chord("G") },
      {
        ...numeralForTest(
          "first-dominant",
          [0, 2],
          ["first-dominant-chord", "key"],
        ),
        ...DOMINANT,
      },
      { ...chordForTest("goal-chord", [4, undefined]), chord: chord("G") },
      {
        ...numeralForTest("goal", [4, undefined], ["goal-chord", "key"]),
        ...DOMINANT,
      },
      {
        ...needingAll("cadence", ["goal"]),
        kind: "Cadence",
        cadence: "Half",
        pattern: halfCadence,
      } as unknown as Hypothesis,
      {
        ...needingAll("group", ["cadence"]),
        kind: "CadencedGroup",
        pattern: cadencedGroup,
        cadenceIds: ["cadence"],
      } as unknown as Hypothesis,
      ...others,
    ];
    return likelihoodsAmong(
      new Map(hypotheses.map((each) => [each.id, each])),
      {
        CadencedGroup: {
          best: [{ id: "group", from: 0, to: 8 }],
          alternatives: [],
          margin: 2,
        },
      },
    ).get("cadence");
  };
  /** A dominant pedal in C major from the given event on. */
  const pedalFrom = (start: number) =>
    ({
      ...needingAll("pedal", []),
      kind: "Pedal",
      start,
      chord: chord("G"),
      pitchClass: 7,
      noteIds: [],
      key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
    }) as unknown as Hypothesis;
  /** The chord before, heard as a pedal six-four between the chord from event 0 and the V. */
  const pedalSixFourBefore = {
    ...needingAll("embellishing", [
      "first-dominant-chord",
      "chord-before",
      "goal-chord",
    ]),
    kind: "EmbellishingChord",
    start: 2,
    end: 4,
    pattern: pedalSixFour,
    role: "Pedal",
    key: undefined,
  } as unknown as Hypothesis;

  it("finds it no likelier than a half where V follows V", () => {
    expect(likelihoodOfHalfCadence(...chordBefore(DOMINANT))).toBe(0.5);
  });

  it("finds it as likely as any where V follows a pre-dominant", () => {
    expect(likelihoodOfHalfCadence(...chordBefore(SUPERTONIC))).toBe(1);
  });

  it("finds it as likely as any where one reading of the chord before is a pre-dominant", () => {
    expect(likelihoodOfHalfCadence(...chordBefore(DOMINANT, SUPERTONIC))).toBe(
      1,
    );
  });

  it("finds it no likelier than a half where a dominant pedal begun at an earlier V runs on beneath it", () => {
    expect(
      likelihoodOfHalfCadence(...chordBefore(TONIC_SIX_FOUR), pedalFrom(0)),
    ).toBe(0.5);
  });

  it("finds it as likely as any where the dominant pedal begins at its own V", () => {
    expect(
      likelihoodOfHalfCadence(...chordBefore(TONIC_SIX_FOUR), pedalFrom(4)),
    ).toBe(1);
  });

  it("finds it no likelier than a half where the chord before embellishes chords on its root", () => {
    expect(
      likelihoodOfHalfCadence(
        ...chordBefore(TONIC_SIX_FOUR),
        pedalSixFourBefore,
      ),
    ).toBe(0.5);
  });

  it("finds it as likely as any where the chord before embellishes a chord on another root", () => {
    expect(
      likelihoodOfHalfCadence(
        ...chordBefore(TONIC_SIX_FOUR),
        { ...chordForTest("first-dominant-chord", [0, 2]), chord: chord("C") },
        pedalSixFourBefore,
      ),
    ).toBe(1);
  });

  it("finds it as likely as any where the chord before, over a dominant pedal, is a pre-dominant", () => {
    expect(
      likelihoodOfHalfCadence(...chordBefore(SUPERTONIC), pedalFrom(0)),
    ).toBe(1);
  });

  it("finds it as likely as any where the chord before, embellishing chords on its root, is a pre-dominant", () => {
    expect(
      likelihoodOfHalfCadence(...chordBefore(SUPERTONIC), pedalSixFourBefore),
    ).toBe(1);
  });

  describe("where a chord offered behind the chord before reads it otherwise", () => {
    /** The chord before, from event 2 to 4, read again behind itself as the reading given. */
    const readingBehind = (reading: Before) => [
      {
        ...chordForTest("chord-behind", [2, 4]),
        chord: chordOf(reading),
        behind: { leaderId: "chord-before", rule: "test" },
      },
      {
        ...numeralForTest("numeral-behind", [2, 4], ["chord-behind", "key"]),
        ...reading,
      },
    ];

    it("finds it as likely as any where only that reading embellishes chords on its root", () => {
      expect(
        likelihoodOfHalfCadence(
          ...chordBefore(TONIC_SIX_FOUR),
          ...readingBehind(TONIC_SIX_FOUR),
          {
            ...pedalSixFourBefore,
            restsOn: ["first-dominant-chord", "chord-behind", "goal-chord"],
          },
        ),
      ).toBe(1);
    });

    it("finds it no likelier than a half where only that reading is a pre-dominant", () => {
      expect(
        likelihoodOfHalfCadence(
          ...chordBefore(DOMINANT),
          ...readingBehind(SUPERTONIC),
        ),
      ).toBe(0.5);
    });
  });
});
