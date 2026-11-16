import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import { noteVoicesAt } from "#state/page/harmonicAnalysisVoices.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;
const voices = noteVoicesAt(
  analysis,
  last,
  interpretationsAt(analysis, last)[0]?.memberIds ?? new Set(),
);

/** The voice of the note with the given key that begins in measure 4. */
const voiceInMeasure4 = (midi: number) =>
  voices.find((each) => {
    const onset = analysis.events[each.eventIndex]?.onset ?? -1;
    return each.midi === midi && onset >= 3 && onset < 4;
  })?.voice;

describe("noteVoicesAt, in measure 4 of Clementi's Sonatina", () => {
  it("places the low G in the bass", () => {
    expect(voiceInMeasure4(43)).toBe("Bass");
  });

  it("places the left hand's descending line in the bass, which it carries down by step", () => {
    expect(voiceInMeasure4(53)).toBe("Bass");
  });

  it("places the right hand's notes in the melody", () => {
    expect(voiceInMeasure4(74)).toBe("Melody");
  });
});
