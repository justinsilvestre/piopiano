import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { between, emerged } from "#state/harmonicAnalysis/authoring.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { bass, innerVoice } from "#state/harmonicAnalysis/patterns/voice.ts";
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

describe("noteVoicesAt, where a reading of the bass and an inner voice hold the same note", () => {
  const voice = (
    id: string,
    pattern: Pattern,
    noteIds: readonly number[],
  ): Hypothesis => ({
    id,
    layer: "Voice",
    label: id,
    claim: "",
    pattern,
    noteIds,
  });
  const hypotheses = [
    voice("low", bass, [0]),
    voice("figure", bass, [1]),
    voice("inner", innerVoice, [1]),
  ];
  const passage: Analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [0, 0.25].map((onset, index) => ({
      onset,
      heard: "",
      revisions:
        index === 0
          ? hypotheses.map((each) => emerged(each.id, between(0, 1)))
          : [],
    })),
    hypotheses,
    notes: [57, 62].map((midi, id) => ({
      id,
      midi,
      spelling: { letter: "A", alter: 0 },
      onset: id / 4,
      end: 1,
      eventIndex: id,
      lineId: 0,
    })),
  };

  it("places the note in the inner voice, as it only fills in the chord above the bass", () => {
    expect(
      noteVoicesAt(passage, 1, new Set(["low", "figure", "inner"])).find(
        (each) => each.midi === 62,
      )?.voice,
    ).toBe("Inner");
  });
});
