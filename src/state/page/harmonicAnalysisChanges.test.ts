import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Evidence,
  Hypothesis,
  MusicalEvent,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  because,
  emerged,
  ended,
  following,
  from,
  heard,
  stronger,
  weaker,
} from "#state/harmonicAnalysis/authoring.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { bass, innerVoice } from "#state/harmonicAnalysis/patterns/voice.ts";
import {
  type ChangeGroup,
  changeCounts,
  changeList,
} from "#state/page/harmonicAnalysisChanges.ts";

const hypothesis = (
  id: string,
  links: Partial<Hypothesis> = {},
): Hypothesis => ({ id, layer: "Key", label: id, claim: "", ...links });

/** A passage in two keys that compete, each with a numeral that rests on it, and two readings that never gain any likelihood. */
const hypotheses = [
  hypothesis("home"),
  hypothesis("away", { rivals: ["home"] }),
  hypothesis("home-numeral", { layer: "Function", dependsOn: ["home"] }),
  hypothesis("away-numeral", { layer: "Function", dependsOn: ["away"] }),
  hypothesis("faint"),
  hypothesis("fainter"),
];

function analysisOf(...events: readonly MusicalEvent[]): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 2,
    events,
    hypotheses,
  };
}

const found = (weight: number) => because("Continuity", weight, "");

const opening = heard(
  0,
  "",
  emerged("faint", from(1, 1), found(0)),
  emerged("away", from(1, 1), found(0.3)),
  emerged("home", from(1, 1), found(0.6)),
  emerged("home-numeral", from(1, 1), following("home", 0.6, "")),
  emerged("away-numeral", from(1, 1), following("away", 0.3, "")),
);

const idsOf = (groups: readonly ChangeGroup[]) =>
  groups.map((group) => group.line.hypothesis.id);

describe("changeList", () => {
  describe("at a note that proposes rival readings", () => {
    const list = changeList(analysisOf(opening), 0);

    it("lists the changes to the most likely way of hearing the passage as the main ones", () => {
      expect(idsOf(list.main)).toEqual(["home"]);
    });

    it("puts a change that follows from a main one beneath it", () => {
      expect(list.main[0]?.followers.map((line) => line.hypothesis.id)).toEqual(
        ["home-numeral"],
      );
    });

    it("lists the changes to the other readings from the likeliest down", () => {
      expect(idsOf(list.others)).toEqual(["away", "faint"]);
    });

    it("puts a change that follows from another reading's beneath that one", () => {
      expect(
        list.others[0]?.followers.map((line) => line.hypothesis.id),
      ).toEqual(["away-numeral"]);
    });

    it("lists at first only the other readings that have some likelihood", () => {
      expect(list.othersListedAtFirst).toBe(1);
    });
  });

  describe("while a reading left out of the most likely way of hearing the passage is chosen", () => {
    const list = changeList(analysisOf(opening), 0, "away");

    it("lists the changes to the way of hearing that takes it as the main ones", () => {
      expect(idsOf(list.main)).toEqual(["away"]);
    });

    it("says that the main changes are those of a less likely way of hearing", () => {
      expect(list.followsAlternative).toBe(true);
    });

    it("counts, for each note, the readings changed in that way of hearing", () => {
      expect(changeCounts(analysisOf(opening), "away", 0)).toEqual([2]);
    });
  });

  describe("at a note that makes another reading the most likely", () => {
    const turn = heard(
      0.25,
      "",
      stronger("away", found(0.5)),
      weaker("home", found(-0.2)),
    );
    const list = changeList(analysisOf(opening, turn), 1);

    it("counts the change to the reading that was the most likely among the main ones", () => {
      expect(idsOf(list.main)).toEqual(["away", "home"]);
    });
  });

  describe("at a note that changes one reading twice", () => {
    const close = heard(
      0.25,
      "",
      stronger("home", found(0.1)),
      ended("home", { start: 0, end: 0.25 }, found(0)),
    );
    const [line] = changeList(analysisOf(opening, close), 1).main.map(
      (group) => group.line,
    );

    it("lists the reading once, with each kind of change", () => {
      expect(line?.kinds).toEqual(["Strengthening", "Boundary"]);
    });

    it("heads the reading with the kind of change that tells most", () => {
      expect(line?.kind).toBe("Strengthening");
    });

    it("gives the reasons for each change", () => {
      expect(line?.evidence).toHaveLength(2);
    });

    it("gives its likelihood before the first change and after the last", () => {
      expect([line?.before, line?.after]).toEqual([0.6, 0.7]);
    });
  });

  describe("at a note where readings end", () => {
    const close = heard(
      0.25,
      "",
      ended("home", { start: 0, end: 0.25 }),
      ended("home-numeral", { start: 0, end: 0.25 }),
      emerged("fainter", from(1, 2), found(0)),
    );
    const list = changeList(analysisOf(opening, close), 1);

    it("puts an ending with no reason of its own beneath the ending of what the reading rests on", () => {
      expect(list.main[0]?.followers.map((line) => line.hypothesis.id)).toEqual(
        ["home-numeral"],
      );
    });

    it("lists none of the other readings at first when none has any likelihood", () => {
      expect(list.othersListedAtFirst).toBe(0);
    });
  });

  describe("at a note that proposes a reading and a part of it, in an analysis that works out likelihoods", () => {
    const live = (id: string, ...evidence: readonly Evidence[]) => ({
      ...emerged(id, from(1, 1), ...evidence),
      standing: "Live" as const,
    });
    const event = {
      ...heard(0, "", live("home", found(0)), live("home-numeral")),
      likelihoods: new Map([
        ["home", 1],
        ["home-numeral", 1],
      ]),
    };
    const list = changeList(analysisOf(event), 0);

    it("puts the part, which has no reason of its own, beneath the reading it rests on", () => {
      expect(list.main[0]?.followers.map((line) => line.hypothesis.id)).toEqual(
        ["home-numeral"],
      );
    });
  });

  describe("at a note that changes two readings, each of which is said to follow from the other", () => {
    const circle = heard(
      0,
      "",
      emerged("home", from(1, 1), following("home-numeral", 0.6, "")),
      emerged("home-numeral", from(1, 1), following("home", 0.6, "")),
    );
    const list = changeList(analysisOf(circle), 0);

    it("lists both", () => {
      expect(idsOf(list.main)).toEqual(["home", "home-numeral"]);
    });
  });

  describe("on the opening of Clementi's Sonatina, written by hand", () => {
    /** The event at which the melody's F in measure 3 steps down to E, and the one at which measure 8 arrives on G. */
    const stepDownToE = 11;
    const arrivalOnG = 45;
    const lineOf = (eventIndex: number, id: string) =>
      [
        ...changeList(clementiSonatina, eventIndex).main,
        ...changeList(clementiSonatina, eventIndex).others,
      ]
        .flatMap((group) => [group.line, ...group.followers])
        .find((line) => line.hypothesis.id === id);

    it("says a new reading looks back when it is about music heard before the event", () => {
      expect(lineOf(22, "phrase-1")?.looksBack).toBe(true);
    });

    it("does not say so of a reading that begins at the event", () => {
      expect(lineOf(0, "key-C")?.looksBack).toBe(false);
    });

    it("says so only of new readings, since every other change is to a reading of music heard before", () => {
      const kindsLookingBack = new Set(
        clementiSonatina.events.flatMap((_, eventIndex) =>
          [
            ...changeList(clementiSonatina, eventIndex).main,
            ...changeList(clementiSonatina, eventIndex).others,
          ]
            .flatMap((group) => [group.line, ...group.followers])
            .filter((line) => line.looksBack)
            .map((line) => line.kind),
        ),
      );
      expect([...kindsLookingBack]).toEqual(["Emergence"]);
    });

    it("says where the reading lies", () => {
      expect(lineOf(stepDownToE, "passing-F-3")?.place).toBe(
        "Measure 3, beat 1",
      );
    });

    it("lists the spans that only come to an end after the other changes", () => {
      const kinds = changeList(clementiSonatina, 18).main.map(
        (group) => group.line.kinds,
      );
      expect(kinds).toEqual([["Emergence"], ["Boundary"]]);
    });

    it("leads with the new chord when measure 8 arrives on G", () => {
      expect(idsOf(changeList(clementiSonatina, arrivalOnG).main)[0]).toBe(
        "chord-G-8",
      );
    });

    it("puts a change that follows from a follower under the same top change", () => {
      const completedTriad = changeList(clementiSonatina, 3).main.find(
        (group) => group.line.hypothesis.id === "chord-C-1",
      );
      expect(
        completedTriad?.followers.map((line) => line.hypothesis.id),
      ).toEqual(["key-C", "numeral-I-1"]);
    });

    it("lists nothing at a note that changes nothing", () => {
      expect(changeList(clementiSonatina, 2)).toEqual({
        main: [],
        others: [],
        othersListedAtFirst: 0,
        answers: [],
        followsAlternative: false,
      });
    });

    it("counts no change at a note that changes nothing in the most likely way of hearing", () => {
      expect(changeCounts(clementiSonatina, undefined, 2)[2]).toBe(0);
    });
  });
});

describe("changeCounts", () => {
  /** A copy of the analysis, whose changes nothing has worked out yet. */
  const fresh = () => ({ ...clementiSonatina });

  it("leaves out the notes after the cursor, which have not been heard", () => {
    expect(changeCounts(fresh(), undefined, 2)[3]).toBeUndefined();
  });

  it("leaves out a note heard before whose changes have not been worked out yet, since working them all out can take long", () => {
    expect(changeCounts(fresh(), undefined, 2)[1]).toBeUndefined();
  });

  it("counts a note heard before once its changes have been worked out", () => {
    const analysis = fresh();
    changeList(analysis, 1);
    expect(changeCounts(analysis, undefined, 2)[1]).toBeDefined();
  });
});

/** Event 26 is the downbeat of measure 5, where the dominant of measure 4 goes on to C; event 49 the D of measure 8, where a C rose instead of falling. */
describe("changeList's answers to expectations on Clementi's Sonatina", () => {
  const engine = engineClementiSonatina();
  const answerLabelled = (eventIndex: number, label: string) =>
    changeList(engine, eventIndex).answers.find(
      (answer) => answer.label === label,
    );

  it("lists the dominant going on to its tonic as met", () => {
    expect(answerLabelled(26, "G to C")?.outcome).toBe("Met");
  });

  it("lists the fourth degree's weaker pull to B in G major, which the C did not follow, under the passing tone's", () => {
    const passing = changeList(engine, 49, "key:0:G").answers.find(
      (answer) => answer.from === 48,
    );
    expect(
      passing?.reasons.find((reason) => reason.label === "C to B")?.outcome,
    ).toBe("GoneAgainst");
  });

  it("lists nothing else for the C of measure 8", () => {
    expect(
      changeList(engine, 49).answers.filter((answer) => answer.from === 48),
    ).toHaveLength(1);
  });

  it("lists only what the note answered", () => {
    expect(
      changeList(engine, 26).answers.every(
        (answer) => answer.answeredAt === 26,
      ),
    ).toBe(true);
  });

  it("lists no answers for an analysis written by hand", () => {
    expect(changeList(clementiSonatina, 5).answers).toEqual([]);
  });
});

describe("changeList at a note an accompaniment figure plays above its real bass", () => {
  const voice = (id: string, pattern: Pattern): Hypothesis =>
    hypothesis(id, { layer: "Voice", pattern, noteIds: [0] });
  const note = {
    id: 0,
    midi: 60,
    spelling: { letter: "C", alter: 0 },
    onset: 0,
    end: 0.25,
    eventIndex: 0,
    lineId: 0,
  } as const;
  const analysisWith = (...voices: readonly Hypothesis[]): Analysis => ({
    ...analysisOf(
      heard(
        0,
        "",
        ...voices.map((each) => emerged(each.id, from(0, 1), found(0.5))),
      ),
    ),
    hypotheses: voices,
    notes: [note],
  });
  const listedIds = (analysis: Analysis) => {
    const list = changeList(analysis, 0);
    return [...list.main, ...list.others].flatMap((group) => [
      group.line.hypothesis.id,
      ...group.followers.map((line) => line.hypothesis.id),
    ]);
  };

  it("lists no new bass for the note", () => {
    expect(
      listedIds(analysisWith(voice("bass", bass), voice("inner", innerVoice))),
    ).not.toContain("bass");
  });

  it("still lists the inner voice that takes the note", () => {
    expect(
      listedIds(analysisWith(voice("bass", bass), voice("inner", innerVoice))),
    ).toContain("inner");
  });

  it("lists a bass that no voice above it takes", () => {
    expect(listedIds(analysisWith(voice("bass", bass)))).toContain("bass");
  });
});
