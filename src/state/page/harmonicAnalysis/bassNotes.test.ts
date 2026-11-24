import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { between, emerged } from "#state/harmonicAnalysis/authoring.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import { bass } from "#state/harmonicAnalysis/patterns/voice.ts";
import { bassNotesAt } from "#state/page/harmonicAnalysis/bassNotes.ts";
import {
  CHORD_OVER_FIGURE,
  withNotesAboveBass,
} from "#state/page/harmonicAnalysis/notesAboveBassForTest.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;
const bassNotes = bassNotesAt(
  analysis,
  last,
  interpretationsAt(analysis, last)[0]?.memberIds ?? new Set(),
);

/** Whether the note with the given key that begins in measure 4 is in the bass. */
const isBassInMeasure4 = (midi: number) =>
  bassNotes.some((each) => {
    const onset = analysis.events[each.eventIndex]?.onset ?? -1;
    return each.midi === midi && onset >= 3 && onset < 4;
  });

/**
 * Hearings reviewed by ear in this project, with no source found for them.
 * A test that a reading is offered stays hard. A test that a reading is preferred, or that another is absent, gives way to a change backed by a source that speaks to this place.
 */
describe("bassNotesAt, in measure 4 of Clementi's Sonatina, reviewed by ear", () => {
  it("takes the low G as the bass", () => {
    expect(isBassInMeasure4(43)).toBe(true);
  });

  it("takes the left hand's descending line as the bass, which it carries down by step", () => {
    expect(isBassInMeasure4(53)).toBe(true);
  });

  it("leaves out the right hand's notes", () => {
    expect(isBassInMeasure4(74)).toBe(false);
  });
});

describe("bassNotesAt, where the bass path takes a note above the real bass of its chord", () => {
  const reading = (id: string, noteIds: readonly number[]): Hypothesis => ({
    id,
    layer: "Voice",
    label: id,
    claim: "",
    pattern: bass,
    noteIds,
  });
  const hypotheses = [reading("low", [0]), reading("figure", [1])];
  const written: Analysis = {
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
  const passage = withNotesAboveBass(written, 1, [1]);
  const midisFor = (...memberIds: readonly string[]) =>
    bassNotesAt(passage, 1, new Set(memberIds)).map((each) => each.midi);

  it("leaves the note out where the chord that hears it so is followed, as it only fills in the chord", () => {
    expect(midisFor("low", "figure", CHORD_OVER_FIGURE)).toEqual([57]);
  });

  it("takes the note as the bass where that chord is not followed", () => {
    expect(midisFor("low", "figure")).toEqual([57, 62]);
  });
});
