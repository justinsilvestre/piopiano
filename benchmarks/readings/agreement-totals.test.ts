import { describe, expect, it } from "vitest";
import { key, spelled } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { summed, totalsOf } from "./agreement-totals";
import type { LabelAgreement } from "./label-agreement";
import type { TimeAgreement } from "./time-agreement";

function agreement(overTime: TimeAgreement): LabelAgreement {
  return {
    label: {
      measure: 1,
      beat: 1,
      key: key("C"),
      numeral: "I",
      chord: {
        root: spelled("C"),
        quality: "Major",
        hasSeventh: false,
        inversion: 0,
      },
      onset: 0,
      end: overTime.time,
    },
    event: 0,
    heard: {
      key: undefined,
      chord: undefined,
      inversion: undefined,
      numeral: undefined,
    },
    overTime,
  };
}

const overTime = {
  time: 1,
  keyTime: 1,
  rootTime: 0.5,
  chordTime: 0.25,
  inversionTime: 0,
  inversionOfTime: 1,
};

describe("totalsOf", () => {
  it("adds the labels' time", () => {
    expect(totalsOf([agreement(overTime), agreement(overTime)]).time).toBe(2);
  });

  it("adds the time on which the chord agrees", () => {
    expect(totalsOf([agreement(overTime), agreement(overTime)]).chord).toBe(
      0.5,
    );
  });
});

describe("summed", () => {
  it("adds the totals of several passages", () => {
    const once = totalsOf([agreement(overTime)]);
    expect(summed([once, once]).root).toBe(1);
  });
});
