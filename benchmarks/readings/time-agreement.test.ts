import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import type { PlacedLabel } from "../references/place-labels";
import type { Heard } from "./heard-at";
import { timeAgreementOf } from "./time-agreement";

const EVENT_ONSETS = [0, 0.25, 0.5, 0.75];

const heard = (root: string, tonic = "C"): Heard => ({
  key: key(tonic),
  chord: chord(root),
  inversion: 0,
  numeral: undefined,
});

/** C major heard on events 0 and 1, G major on events 2 and 3, with the key changing to G at event 3. */
const HEARD = [heard("C"), heard("C"), heard("G"), heard("G", "G")];

function label(
  numeral: string,
  [onset, end]: readonly [number, number],
): PlacedLabel {
  return {
    measure: 1,
    beat: 1,
    key: key("C"),
    numeral,
    chord: chordOfNumeral(numeral, key("C")),
    onset,
    end,
  };
}

const overTime = (placed: PlacedLabel) =>
  timeAgreementOf(placed, HEARD, EVENT_ONSETS);

describe("timeAgreementOf", () => {
  it("gives the label's time", () => {
    expect(overTime(label("I", [0, 1])).time).toBe(1);
  });

  it("counts the time of each event inside the label whose chord agrees", () => {
    expect(overTime(label("I", [0, 1])).chordTime).toBe(0.5);
  });

  it("counts a seventh chord as agreeing with its triad", () => {
    expect(overTime(label("V7", [0.5, 1])).chordTime).toBe(0.5);
  });

  it("counts the time during which the key agrees", () => {
    expect(overTime(label("V", [0.5, 1])).keyTime).toBe(0.25);
  });

  it("counts the event sounding at an onset that falls between events", () => {
    expect(overTime(label("I", [0.125, 0.5])).chordTime).toBe(0.375);
  });

  it("counts the time during which the root agrees", () => {
    expect(overTime(label("V", [0, 1])).rootTime).toBe(0.5);
  });

  it("counts a tonic six-four heard where the expert writes the dominant as agreeing", () => {
    const sixFour = [{ ...heard("C"), inversion: 2 }];
    expect(timeAgreementOf(label("V", [0, 0.25]), sixFour, [0]).chordTime).toBe(
      0.25,
    );
  });

  it("counts the time during which the chord and its bass member agree", () => {
    expect(overTime(label("I", [0, 1])).inversionTime).toBe(0.5);
  });

  it("counts no time for the inversion where the figure does not settle it", () => {
    expect(overTime(label("V754", [0.5, 1])).inversionOfTime).toBe(0);
  });

  it("stops each event's time at the label's end", () => {
    expect(overTime(label("I", [0, 0.375])).chordTime).toBe(0.375);
  });
});
