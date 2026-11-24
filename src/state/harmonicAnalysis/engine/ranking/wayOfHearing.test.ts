import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { cadentialSixFourPassageForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  likeliestWayOfHearing,
  segmentAt,
  takes,
  takesAt,
  wayOfHearingThrough,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";

const observations = observe(steps);
const snapshots = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

/** The whole passage as heard at its last note: C major throughout, with G major offered beside it. */
const last = snapshots.at(-1) ?? snapshots[0];
if (last === undefined) throw new Error("The passage has no events.");
const { hypotheses, rankings } = last;
const likeliest = likeliestWayOfHearing(rankings);
/** The one rival key at the end: G major, taken from measure 6. */
const rivalId = rankings.Key?.alternatives[0]?.id ?? "";
const rival = wayOfHearingThrough(rankings, rivalId) ?? likeliest;

const M7_DOMINANT = eventAt(7, 4);
const DOMINANT_IN_G = "numeral:chord:43:D:G";

describe("likeliestWayOfHearing", () => {
  it("takes the best path of each ranked layer", () => {
    expect(likeliest.Key).toBe(rankings.Key?.best);
  });
});

describe("wayOfHearingThrough", () => {
  it("takes the best path through a hypothesis off the best path, in its own layer", () => {
    const alternative = rankings.Key?.alternatives[0];
    expect(rival.Key).toEqual(
      alternative &&
        pathWithDetour(rankings.Key?.best ?? [], alternative.detour),
    );
  });

  it("takes the best path of every other layer", () => {
    expect(rival.Chord).toBe(rankings.Chord?.best);
  });

  it("is the likeliest way of hearing for a hypothesis on a best path", () => {
    expect(
      wayOfHearingThrough(rankings, rankings.Key?.best[0]?.id ?? ""),
    ).toEqual(likeliest);
  });

  it("is undefined for a hypothesis that is not ranked", () => {
    expect(wayOfHearingThrough(rankings, DOMINANT_IN_G)).toBeUndefined();
  });
});

describe("segmentAt", () => {
  it("gives the hypothesis a layer's path takes at the event", () => {
    expect(segmentAt(likeliest, "Key", M7_DOMINANT)?.id).toBe("key:0:C");
  });
});

describe("takesAt", () => {
  it("holds for a ranked hypothesis where its layer's path takes it", () => {
    expect(takesAt(rival, hypotheses, "key:0:G", M7_DOMINANT)).toBe(true);
  });

  it("fails for a ranked hypothesis at an event where the path takes another", () => {
    expect(takesAt(rival, hypotheses, "key:0:G", 0)).toBe(false);
  });

  it("holds for a Roman numeral where its chord is taken and the key taken there is its key", () => {
    expect(takesAt(rival, hypotheses, DOMINANT_IN_G, M7_DOMINANT)).toBe(true);
  });

  it("holds for a phrase under way where the path takes the same phrase heard to its cadence", () => {
    const heardOn = hypotheses.get(likeliest.Phrase?.[0]?.id ?? "");
    const underWay = [...hypotheses.values()].find(
      (each) =>
        each.pattern.id === "phrase-begun" && each.start === heardOn?.start,
    );
    expect(takesAt(likeliest, hypotheses, underWay?.id ?? "", 0)).toBe(true);
  });

  it("fails for a Roman numeral under a way of hearing that takes another key there", () => {
    expect(takesAt(likeliest, hypotheses, DOMINANT_IN_G, M7_DOMINANT)).toBe(
      false,
    );
  });
});

describe("takes", () => {
  it("holds for an embellishing tone that decorates the chord taken at its note", () => {
    expect(takes(likeliest, hypotheses, "melody:15:Passing")).toBe(true);
  });

  it("fails for a hypothesis that is ruled out", () => {
    expect(takes(likeliest, hypotheses, "melody:17:Passing")).toBe(false);
  });

  describe("for a cadential six-four with two rival resolutions", () => {
    const passage = new Map(
      cadentialSixFourPassageForTest().map((each) => [each.id, each]),
    );
    /** A way of hearing that takes the six-four and then the chord given. */
    const wayResolvedBy = (dominantChordId: string) => ({
      Key: [{ id: "key", from: 0, to: 4 }],
      Chord: [
        { id: "six-four-chord", from: 0, to: 2 },
        { id: dominantChordId, from: 2, to: 4 },
      ],
    });

    it("holds where the way of hearing takes the one resolution", () => {
      expect(takes(wayResolvedBy("dominant-chord"), passage, "cadential")).toBe(
        true,
      );
    });

    it("holds where the way of hearing takes the other", () => {
      expect(
        takes(wayResolvedBy("dominant-seventh-chord"), passage, "cadential"),
      ).toBe(true);
    });
  });
});
