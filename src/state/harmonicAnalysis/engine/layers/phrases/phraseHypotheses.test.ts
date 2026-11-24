import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  cadenceLabels,
  phraseLabelOf,
} from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import { phraseConditions } from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const I = ["C3", "E4", "G4", "C5"];
const ii6 = ["F3", "F4", "A4", "D5"];
const V = ["G2", "D4", "G4", "B4"];
const V7 = ["G2", "F4", "G4", "B4"];
const vi = ["A2", "E4", "A4", "C5"];
const ii = ["D3", "F4", "A4", "D5"];
const IV = ["F3", "F4", "A4", "C5"];

/** Four measures of half-note chords, opening I–ii⁶–V–I and ending on V, the melody of the third measure unlike the first's. */
const antecedent = [I, ii6, V, I, ["A2", "E4", "A4", "E5"], ii, V, V];
/** Four measures with the same opening, ending V⁷–I. */
const consequent = [I, ii6, V, I, ii6, V7, I, I];

describe("phrases heard by the engine", () => {
  it("hears a phrase ending with a half cadence", () => {
    expect(labelsOf(chords(...antecedent, I), "Phrase")).toContain("Phrase");
  });

  it("hears a half cadence answered by a perfect authentic one as a period", () => {
    expect(labelsOf(chords(...antecedent, ...consequent), "Phrase")).toContain(
      "Period",
    );
  });

  it("hears the period's first phrase as its antecedent", () => {
    expect(labelsOf(chords(...antecedent, ...consequent), "Phrase")).toContain(
      "Antecedent",
    );
  });

  it("hears the period's second phrase as its consequent", () => {
    expect(labelsOf(chords(...antecedent, ...consequent), "Phrase")).toContain(
      "Consequent",
    );
  });

  it("hears a period whose phrases begin alike as a parallel period", () => {
    expect(labelsOf(chords(...antecedent, ...consequent), "Phrase")).toContain(
      "Parallel period",
    );
  });

  it("hears a period whose phrases begin differently as a contrasting period", () => {
    const quarters = (at: number, voicings: readonly (readonly string[])[]) =>
      voicings.map(([bass = "C3", ...upper], index) =>
        block(at + index / 4, 0.25, bass, ...upper),
      );
    const events = [
      ...chords(...antecedent),
      ...quarters(4, [
        vi,
        ["A2", "E4", "A4", "E5"],
        IV,
        ["F3", "F4", "A4", "A5"],
      ]),
      ...chords(ii, V, ii6, V7, I, I).map((each) => ({
        ...each,
        at: each.at + 5,
      })),
    ];
    expect(labelsOf(events, "Phrase")).toContain("Contrasting period");
  });

  it("hears a period whose second phrase begins transposed over other harmony as a sequential period", () => {
    const transposed = [ii, ["C3", "G4", "C5", "E5"], V, I, ii6, V7, I, I];
    expect(labelsOf(chords(...antecedent, ...transposed), "Phrase")).toContain(
      "Sequential period",
    );
  });

  it("hears two pairs whose second ends more strongly as a double period", () => {
    const events = chords(
      ...antecedent,
      ...antecedent,
      ...antecedent,
      ...consequent,
    );
    expect(labelsOf(events, "Phrase")).toContain("Double period");
  });

  it("hears two half cadences answered by a perfect authentic one as a three-phrase period", () => {
    const events = chords(...antecedent, ...antecedent, ...consequent);
    expect(labelsOf(events, "Phrase")).toContain("Three-phrase period");
  });

  it("hears three phrases beginning alike whose last cadence is weakest as a phrase group", () => {
    const events = chords(...consequent, ...consequent, ...antecedent, I);
    expect(labelsOf(events, "Phrase")).toContain("Phrase group");
  });

  it("hears two phrases ending with perfect authentic cadences as a pair that is not a period", () => {
    expect(labelsOf(chords(...consequent, ...consequent), "Phrase")).toContain(
      "Phrase pair that is not a period",
    );
  });
});

function block(
  at: number,
  length: number,
  bass: string,
  ...upper: string[]
): TestEvent {
  return {
    at,
    notes: [
      { name: bass, length, hand: "LeftHand" },
      ...upper.map((name) => ({ name, length })),
    ],
  };
}

/** A one-measure idea on I, repeated on V, then a busier measure and a cadence. */
const sentence: readonly TestEvent[] = [
  block(0, 0.5, "C3", "E4", "G4", "E5"),
  block(0.5, 0.5, "C3", "E4", "C5", "G5"),
  block(1, 0.5, "G2", "D4", "G4", "D5"),
  block(1.5, 0.5, "G2", "D4", "B4", "F5"),
  block(2, 0.25, "F3", "F4", "A4", "C5"),
  block(2.25, 0.25, "F3", "F4", "A4", "D5"),
  block(2.5, 0.25, "F3", "F4", "A4", "C5"),
  block(2.75, 0.25, "F3", "F4", "A4", "D5"),
  block(3, 0.5, "G2", "D4", "G4", "B4"),
  block(3.5, 0.5, "C3", "E4", "G4", "C5"),
];

describe("phrase layouts heard by the engine", () => {
  it("hears an idea repeated at once, then a busier passage to the cadence, as a sentence", () => {
    expect(labelsOf(sentence, "Phrase")).toContain("Sentence");
  });

  it("hears the sentence's opening idea as its basic idea", () => {
    expect(labelsOf(sentence, "Phrase")).toContain("Basic idea");
  });

  it("hears the idea and its repetition as the presentation", () => {
    expect(labelsOf(sentence, "Phrase")).toContain("Presentation");
  });

  it("hears the rest of the sentence as its continuation", () => {
    expect(labelsOf(sentence, "Phrase")).toContain("Continuation");
  });

  it("hears a half-measure unit repeated in the continuation as fragmentation", () => {
    expect(labelsOf(sentence, "Phrase")).toContain("Fragmentation");
  });

  it("hears an idea followed by a different one, then a busier passage, as a sentence-like phrase", () => {
    const events: readonly TestEvent[] = [
      ...chords(I, ii6, V, I),
      block(2, 1, "A2", "E4", "A4", "E5"),
      block(3, 1, "D3", "F4", "A4", "A5"),
      ...[IV, ii6, IV, ii6, IV, ii6, IV, ii6, IV, ii6].map(
        ([bass = "C3", ...upper], index) =>
          block(4 + index / 4, 0.25, bass, ...upper),
      ),
      block(6.5, 0.5, "G2", "F4", "G4", "B4"),
      block(7, 0.5, "C3", "E4", "G4", "C5"),
    ];
    expect(labelsOf(events, "Phrase")).toContain("Sentence-like phrase");
  });

  it("hears a cadence's goal beginning as the phrase began as a phrase overlap", () => {
    const events = chords(I, ii6, vi, IV, ii, V7, I, ii6, vi, IV, ii, V7, I, I);
    expect(labelsOf(events, "Phrase")).toContain("Phrase overlap");
  });
});

describe("phrases weighed by the engine", () => {
  /** Whether the phrase meets the condition as it opens at the consequent's goal, the first chord of measure 8. */
  const isMetAtGoal = (id: string) =>
    hypothesisAt(
      snapshotsOf(chords(...antecedent, ...consequent)),
      14,
      id,
    )?.reasons.find(
      (each) => each.condition === phraseConditions.noReturnInside,
    )?.isMet;

  it("finds a phrase over a whole parallel period unlikely as soon as its cadence is heard, since it begins again as it began after the antecedent's cadence", () => {
    expect(
      hypothesisAt(
        snapshotsOf(chords(...antecedent, ...consequent)),
        14,
        "phrase:0:14",
      )?.status,
    ).toBe("Unlikely");
  });

  it("finds that the period's consequent does not begin again inside", () => {
    expect(isMetAtGoal("phrase:8:14")).toBe(true);
  });

  it("hears a phrase beginning where an unlikely phrase ends", () => {
    // The phrase from the start to the consequent's first chord ends at event 9 and is unlikely once the next chord is heard.
    expect(
      hypothesisAt(
        snapshotsOf(chords(...antecedent, ...consequent)),
        14,
        "phrase:9:14",
      ),
    ).toBeDefined();
  });

  /** Two phrases of three measures each, the second beginning on the goal chord of the first, at the downbeat of measure 4. */
  const overlapping = chords(
    I,
    ii6,
    vi,
    IV,
    ii,
    V7,
    I,
    ii6,
    vi,
    IV,
    ii,
    V7,
    I,
    I,
  );

  it("finds a phrase beginning on the goal chord of the phrase before most likely, where that goal arrives at a downbeat", () => {
    expect(
      snapshotsOf(overlapping).at(-1)?.likelihoods.get("phrase:6:12:entered:7"),
    ).toBe(1);
  });

  it("counts nothing against a phrase whose goal at a downbeat begins again as the phrase began", () => {
    expect(
      hypothesisAt(snapshotsOf(overlapping), 13, "phrase:0:6")?.reasons.find(
        (each) => each.condition === phraseConditions.noReturnAtGoal,
      )?.isMet,
    ).toBe(true);
  });

  it("hears a phrase under way after a phrase that is ranked behind at its goal but not unlikely", () => {
    // The phrase from the start to the consequent's first chord ends at event 9, ranked behind the antecedent.
    expect(
      hypothesisAt(
        snapshotsOf(chords(...antecedent, ...consequent)),
        9,
        "phrase-begun:9",
      )?.status,
    ).toBe("Open");
  });
});

describe("phrases heard by the engine where the music stops", () => {
  const period = snapshotsOf(chords(...antecedent, ...consequent));
  /** Six measures of half-note chords with no cadence before the V⁷–I of the last, two measures longer than a typical phrase. */
  const sixMeasures = snapshotsOf(
    chords(I, IV, vi, ii, IV, vi, ii6, IV, ii6, V7, I, I),
  );

  it("ends the last phrase where the music stops", () => {
    expect(period.at(-1)?.hypotheses.get("phrase:8:14")?.end).toBe(16);
  });

  it("hears the melody pause where the music stops", () => {
    expect(
      period
        .at(-1)
        ?.hypotheses.get("phrase:8:14")
        ?.reasons.find((each) => each.condition === phraseConditions.pause)
        ?.isMet,
    ).toBe(true);
  });

  /** Whether the phrase under way from the start has gone on past no cadence that closes it, in the snapshot given. */
  const hasPassedNoCadence = (at: number) =>
    sixMeasures
      .at(at)
      ?.hypotheses.get("phrase-begun:0")
      ?.reasons.find((each) => each.condition === phraseConditions.noCadenceYet)
      ?.isMet;

  it("hears the phrase under way going on past an atypically long phrase's cadence before the music stops", () => {
    expect(hasPassedNoCadence(-2)).toBe(true);
  });

  it("hears the phrase under way closed by that cadence once the music stops", () => {
    expect(hasPassedNoCadence(-1)).toBe(false);
  });

  it("hears two measures to a last cadence after a period as going on, not as a phrase that closes, once the music stops", () => {
    const withTail = snapshotsOf(
      chords(...antecedent, ...consequent, ii6, V7, I, I),
    );
    expect(
      withTail
        .at(-1)
        ?.hypotheses.get("phrase-begun:16")
        ?.reasons.find(
          (each) => each.condition === phraseConditions.noCadenceYet,
        )?.isMet,
    ).toBe(true);
  });
});

describe("cadenced groups heard by the engine", () => {
  const period = () => snapshotsOf(chords(...antecedent, ...consequent));
  const V6 = ["B2", "D4", "G4", "D5"];
  /** Seven measures whose fourth ends on an inverted imperfect authentic cadence (V⁶–I), followed by a half and a perfect authentic cadence. */
  const withInvertedCadence = () =>
    snapshotsOf(
      chords(I, IV, I, IV, I, ii6, V6, I, IV, ii6, V, I, ii6, V7, I, I),
    );
  const goalsOf = (
    snapshots: ReturnType<typeof snapshotsOf>,
    kind: "Phrase" | "CadencedGroup",
  ) =>
    [...(snapshots.at(-1)?.hypotheses.values() ?? [])].flatMap((each) =>
      each.kind === kind && each.cadenceIds.length > 0 ? [each.goal] : [],
    );

  it("hears a cadenced group closed by the antecedent's half cadence", () => {
    expect(hypothesisAt(period(), 15, "cadenced-group:0:6")?.status).toBe(
      "Ended",
    );
  });

  it("rests a cadenced group on the phrases that end at its goal", () => {
    expect(hypothesisAt(period(), 15, "cadenced-group:0:6")?.restsOn).toContain(
      "phrase:0:6",
    );
  });

  it("hears a phrase ending with an inverted imperfect authentic cadence", () => {
    expect(goalsOf(withInvertedCadence(), "Phrase")).toContain(7);
  });

  it("closes no cadenced group with an inverted imperfect authentic cadence", () => {
    expect(
      [...(withInvertedCadence().at(-1)?.hypotheses.values() ?? [])].flatMap(
        (each) => (each.kind === "CadencedGroup" ? each.cadenceIds : []),
      ),
    ).not.toContain("cadence:numeral:chord:7:C:C:Authentic");
  });
});

describe("phrases running on through an imperfect authentic cadence", () => {
  const I3 = ["C3", "G4", "C5", "E5"];
  const iii = ["E3", "E4", "G4", "B4"];
  /** Three measures to an imperfect authentic cadence at the downbeat of measure 4 (V–I with 3̂ on top). */
  const toImperfect = [I, vi, IV, vi, ii6, V, I3];
  /** Whether the phrase over the whole passage counts no cadence inside it, as it opens at the perfect authentic cadence at the downbeat of measure 8. */
  const isClearInside = (voicings: readonly (readonly string[])[]) =>
    hypothesisAt(
      snapshotsOf(chords(...voicings)),
      14,
      "phrase:0:14",
    )?.reasons.find(
      (each) => each.condition === phraseConditions.noCadenceInside,
    )?.isMet;

  it("counts nothing against a phrase for an imperfect authentic cadence that it runs on through to a perfect one in the same key", () => {
    expect(
      isClearInside([...toImperfect, I, vi, iii, vi, iii, IV, V7, I, I]),
    ).toBe(true);
  });

  it("counts the imperfect authentic cadence against a phrase that begins again as it began right after it", () => {
    expect(
      isClearInside([...toImperfect, I3, I, vi, IV, vi, ii6, V7, I, I]),
    ).toBe(false);
  });
});

describe("closing sections heard by the engine", () => {
  /** The period, its perfect authentic cadence restated at once as V⁷–I twice, then a held tonic. */
  const restated = () =>
    snapshotsOf(
      chords(...antecedent, ...consequent.slice(0, -1), V7, I, V7, I, I),
    );
  const closingSectionsOf = (snapshots: ReturnType<typeof snapshotsOf>) =>
    [...(snapshots.at(-1)?.hypotheses.values() ?? [])].flatMap((each) =>
      each.kind === "CadencedGroup" &&
      each.id.startsWith("closing-section:") &&
      each.status !== "Closed"
        ? [each.id]
        : [],
    );

  it("hears a closing section from the end of a perfect authentic cadence to the authentic cadence that restates it", () => {
    expect(closingSectionsOf(restated())).toContain("closing-section:15:16");
  });

  it("hears no closing section from where the antecedent's half cadence ends", () => {
    expect(
      closingSectionsOf(
        snapshotsOf(chords(...antecedent, ...consequent)),
      ).filter((id) => id.startsWith("closing-section:8:")),
    ).toEqual([]);
  });
});

describe("standings on the dominant heard by the engine", () => {
  const V65ofV = ["F#3", "A4", "C5", "D5"];
  /** The antecedent's half cadence, its dominant then reached again from V⁶₅/V and held. */
  const restated = () =>
    snapshotsOf(chords(...antecedent, V65ofV, V, ["G2", "D4", "G4", "D5"]));
  const standingsOf = (snapshots: ReturnType<typeof snapshotsOf>) =>
    [...(snapshots.at(-1)?.hypotheses.values() ?? [])].flatMap((each) =>
      each.kind === "CadencedGroup" &&
      each.id.startsWith("standing-on-the-dominant:") &&
      each.status !== "Closed"
        ? [each.id]
        : [],
    );

  it("hears a standing on the dominant from the end of a half cadence to the half cadence that restates its dominant", () => {
    expect(standingsOf(restated())).toContain("standing-on-the-dominant:8:9");
  });

  it("hears no standing on the dominant where the consequent begins on the tonic", () => {
    expect(
      standingsOf(snapshotsOf(chords(...antecedent, ...consequent))),
    ).toEqual([]);
  });

  it("labels the half cadence that restates the dominant as ending the standing on the dominant", () => {
    const end = restated().at(-1);
    const restatement = [...(end?.hypotheses.values() ?? [])].find(
      (each) =>
        each.kind === "Cadence" &&
        each.cadence === "Half" &&
        each.goalStart === 9,
    );
    expect(
      restatement === undefined
        ? undefined
        : phraseLabelOf(restatement)?.condition,
    ).toBe(cadenceLabels.endsStanding);
  });
});

describe("half cadences passed by a phrase", () => {
  /** Three measures of half-note chords, then V on the downbeat of the fourth going on within its beat through vi and V⁷ to I on beat 3. */
  const goingOn = [
    ...chords(I, ii6, V, I, vi, ii),
    block(3, 0.125, "G2", "D4", "G4", "B4"),
    block(3.125, 0.125, "A2", "E4", "A4", "C5"),
    block(3.25, 0.25, "G2", "F4", "G4", "B4"),
    block(3.5, 0.5, "C3", "E4", "G4", "C5"),
    block(4, 0.5, "C3", "E4", "G4", "E5"),
  ];

  it("counts no half cadence inside a phrase where its V goes straight on within its beat", () => {
    expect(
      hypothesisAt(snapshotsOf(goingOn), 10, "phrase:0:9")?.reasons.find(
        (each) => each.condition === phraseConditions.noCadenceInside,
      )?.isMet,
    ).toBe(true);
  });
});
