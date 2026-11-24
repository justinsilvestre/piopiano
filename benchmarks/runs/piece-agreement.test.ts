import { describe, expect, it } from "vitest";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { chords, measuresOf, stepsOf } from "#state/measureFixtures.ts";
import {
  measurePiece,
  type PieceJob,
  preparedPiece,
  scoredPiece,
} from "./piece-agreement";
import { bytesOfSnapshots, snapshotsOfBytes } from "./saved-snapshots.ts";

const tonic = chords([[[0, 4], [64, 67, 72], [48]]]);
const dominant = chords([[[0, 4], [62, 67, 71], [43]]]);
const bars = [tonic, dominant, tonic];

const jobOf = (
  texts: readonly string[],
  ends: PieceJob["ends"] = "Piece",
): PieceJob => ({
  score: { steps: stepsOf(bars), measures: measuresOf(bars) },
  experts: texts.map((text, index) => ({
    name: `expert ${index}`,
    text,
    cadenceTable: undefined,
    marksPhraseEnds: false,
  })),
  ends,
  measures: undefined,
});

const job = (texts: readonly string[], ends: PieceJob["ends"] = "Piece") =>
  measurePiece(jobOf(texts, ends));

const CADENCE = "m1 C: I\nm2 V\nm3 I";

describe("measurePiece", () => {
  it("gives figures for each expert", () => {
    expect(job([CADENCE, CADENCE]).experts).toHaveLength(2);
  });

  it("compares the two experts over the whole passage", () => {
    expect(job([CADENCE, "m1 C: I\nm2 V7\nm3 I"]).between?.chord).toBe(3);
  });

  it("measures the time during which the experts name the same chord", () => {
    expect(job([CADENCE, CADENCE]).agreed.hindsight.chord.time).toBe(3);
  });

  it("has no comparison of experts where there is one", () => {
    expect(job([CADENCE]).between).toBeUndefined();
  });

  it("stops a theme where its analysis marks the first variation", () => {
    expect(
      job(["m1 C: I\nm2 V\nForm: Variation 1\nm3 I"], "Theme").events,
    ).toBe(2);
  });

  it("refuses a theme whose end is not marked", () => {
    expect(() => job([CADENCE], "Theme")).toThrow();
  });
});

describe("scoredPiece", () => {
  it("measures saved snapshots as it measures the engine's own", () => {
    const pieceJob = jobOf([CADENCE, "m1 C: I\nm2 V7\nm3 I"]);
    const prepared = preparedPiece(pieceJob);
    const saved = snapshotsOfBytes(
      bytesOfSnapshots(analyse(observe(prepared.passage.steps))),
    );
    expect(scoredPiece(pieceJob, prepared, saved)).toEqual(
      measurePiece(pieceJob),
    );
  });
});
