import { describe, expect, it } from "vitest";
import type {
  Analysis,
  AnalysisNote,
  Hypothesis,
  Segment,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  because,
  between,
  emerged,
} from "#state/harmonicAnalysis/authoring.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { bass } from "#state/harmonicAnalysis/patterns/voice.ts";
import { bassesDrawnAt } from "#state/page/harmonicAnalysis/bassDrawn.ts";
import { withNotesAboveBass } from "#state/page/harmonicAnalysis/notesAboveBassForTest.ts";

/** A3 on beat 1, then D4, C4 and D4 on beats 2 to 4: notes 0–3. */
const notes: readonly AnalysisNote[] = [57, 62, 60, 62].map((midi, id) => ({
  id,
  midi,
  spelling: { letter: "A", alter: 0 },
  onset: id / 4,
  end: (id + 1) / 4,
  eventIndex: id,
  lineId: 0,
}));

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

/** The passage with the hypotheses given, all heard from its start, and the best path of the bass given after its last event. */
function analysisOf(
  hypotheses: readonly Hypothesis[],
  best: readonly Segment[],
): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [0, 0.25, 0.5, 0.75].map((onset, index) => ({
      onset,
      heard: "",
      revisions:
        index === 0
          ? hypotheses.map((each) =>
              emerged(each.id, between(0, 1), because("BassSupport", 1, "")),
            )
          : [],
      rankings:
        index === 3
          ? { Voice: { best, alternatives: [], margin: 2 } }
          : undefined,
    })),
    hypotheses,
    notes,
  };
}

const readings = [
  voice("a", bass, [0]),
  voice("d", bass, [1]),
  voice("c", bass, [2]),
  voice("d2", bass, [3]),
];
const path = [
  { id: "a", from: 0, to: 1 },
  { id: "d", from: 1, to: 2 },
  { id: "c", from: 2, to: 3 },
  { id: "d2", from: 3, to: 4 },
];

describe("bassesDrawnAt", () => {
  it("draws each reading of the bass on the best path where the path takes it", () => {
    expect(
      bassesDrawnAt(analysisOf(readings, path), 3).map((each) => each.id),
    ).toEqual(["a", "d", "c", "d2"]);
  });

  it("draws the bass on under the notes the path takes that lie above the real bass of their chord", () => {
    const passage = withNotesAboveBass(
      analysisOf(readings, path),
      3,
      [1, 2, 3],
    );
    expect(bassesDrawnAt(passage, 3)).toEqual([
      { id: "a", noteId: 0, from: 0, to: 4 },
    ]);
  });

  it("names each note of a reading held over several notes from where it is struck", () => {
    const held = voice("held", bass, [0, 2]);
    expect(
      bassesDrawnAt(analysisOf([held], [{ id: "held", from: 0, to: 4 }]), 3),
    ).toEqual([
      { id: "held", noteId: 0, from: 0, to: 2 },
      { id: "held", noteId: 2, from: 2, to: 4 },
    ]);
  });
});
