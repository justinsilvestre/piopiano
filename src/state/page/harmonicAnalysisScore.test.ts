import { describe, expect, it } from "vitest";
import { actions } from "#state/app/appAction.ts";
import * as ScoreEffect from "#state/effects/scoreEffects.ts";
import {
  init as example,
  type Model,
  type Open,
  update,
} from "#state/page/harmonicAnalysis.ts";
import {
  longPiece,
  longScore,
  session,
} from "#state/page/harmonicAnalysisFixtures.ts";
import {
  onExcerptBuilt,
  onExcerptFailed,
  onScoreExtracted,
  onScoreExtractFailed,
  opened,
} from "#state/page/harmonicAnalysisScore.ts";

const [waiting, askedFor] = opened(longPiece, example);
const [extracted, askedOnOpening] = onScoreExtracted(
  session,
  longPiece.id,
  longScore,
  waiting,
);

function open(model: Model): Open {
  if (model.kind !== "Open") throw new Error("The page is not open.");
  return model;
}

/** The request for the notation of a stretch of the long piece, given its first and last measures' positions. */
const requestFor = (firstMeasure: number, lastMeasure: number) =>
  ScoreEffect.buildExcerpt(
    `analysis long ${firstMeasure}-${lastMeasure}`,
    longPiece,
    {
      firstMeasure,
      lastMeasure,
      adaptations: [],
      tempoBpm: 0,
      layout: "InPlace",
    },
  );

/** The long piece with its first stretch drawn. */
const drawn = open(onExcerptBuilt("analysis long 0-15", "<first/>", extracted));

/** The page after the cursor is put on the first note of the measure at a position in the piece. */
const atMeasure = (measureIndex: number, model: Open) =>
  update(session, actions.harmonicAnalysisEventChosen(measureIndex * 2), model);

/** The stretches of notation asked for when the cursor is put on a measure, leaving out the sound. */
const askedAtMeasure = (measureIndex: number, model: Open) =>
  atMeasure(measureIndex, model)[1].filter(
    (effect) => effect.type === "buildExcerpt",
  );

describe("opened", () => {
  it("waits for the piece's notes", () => {
    expect(waiting).toEqual({
      kind: "Loading",
      subject: {
        pieceId: "long",
        title: "Long",
        composer: "",
        passage: undefined,
      },
    });
  });

  it("asks for the piece's notes", () => {
    expect(askedFor).toEqual([ScoreEffect.extractScore(longPiece)]);
  });

  it("keeps a page that already shows the piece", () => {
    expect(opened(longPiece, drawn)).toEqual([drawn, []]);
  });
});

describe("onScoreExtracted", () => {
  it("opens the piece on its first note", () => {
    expect(open(extracted).eventIndex).toBe(0);
  });

  it("has an event for every step of the piece", () => {
    expect(open(extracted).analysis.events).toHaveLength(80);
  });

  it("knows the notes to sound at each event from the piece itself", () => {
    expect(open(extracted).notesStruck[1]?.map(({ midi }) => midi)).toEqual([
      64,
    ]);
  });

  it("asks for the notation of the first sixteen measures", () => {
    expect(askedOnOpening).toEqual([requestFor(0, 15)]);
  });

  it("ignores the notes of a piece the page is not waiting for", () => {
    expect(onScoreExtracted(session, "other", longScore, waiting)).toEqual([
      waiting,
      [],
    ]);
  });

  it("says the piece cannot be read when it has no notes", () => {
    const empty = { steps: [], measures: longScore.measures };
    const [model] = onScoreExtracted(session, longPiece.id, empty, waiting);
    expect(model.kind).toBe("Unreadable");
  });
});

describe("onScoreExtractFailed", () => {
  it("says the piece cannot be read", () => {
    expect(onScoreExtractFailed(longPiece.id, waiting).kind).toBe("Unreadable");
  });
});

describe("onExcerptBuilt", () => {
  it("draws the stretch the page is waiting for", () => {
    expect(drawn.sheet).toEqual({
      stretch: { firstMeasure: 0, lastMeasure: 15 },
      musicXml: "<first/>",
      drawn: undefined,
    });
  });

  it("ignores the notation of a stretch it is not waiting for", () => {
    expect(onExcerptBuilt("analysis long 12-27", "<late/>", extracted)).toBe(
      extracted,
    );
  });
});

describe("moving the cursor through a long piece", () => {
  it("asks for nothing while the cursor stays well inside the stretch drawn", () => {
    expect(askedAtMeasure(13, drawn)).toEqual([]);
  });

  it("asks for the next stretch when fewer than two measures follow the cursor's", () => {
    expect(askedAtMeasure(14, drawn)).toEqual([requestFor(12, 27)]);
  });

  it("keeps the stretch drawn in view until the next one arrives", () => {
    expect(open(atMeasure(14, drawn)[0]).sheet).toBe(drawn.sheet);
  });

  it("asks only once for a stretch that is on its way", () => {
    const [onItsWay] = atMeasure(14, drawn);
    expect(askedAtMeasure(15, open(onItsWay))).toEqual([]);
  });

  it("asks for the last stretch when the cursor jumps to the end", () => {
    expect(askedAtMeasure(39, drawn)).toEqual([requestFor(24, 39)]);
  });

  it("stops waiting when the cursor comes back into the stretch drawn", () => {
    const [onItsWay] = atMeasure(14, drawn);
    expect(open(atMeasure(5, open(onItsWay))[0]).awaited).toBeUndefined();
  });

  it("sounds the piece's own notes at the event reached", () => {
    const [, effects] = atMeasure(14, drawn);
    expect(effects[0]).toMatchObject({ type: "playNotes" });
  });

  it("moves to the first event of a measure chosen in the stretch drawn", () => {
    const next = open(
      onExcerptBuilt("analysis long 12-27", "<next/>", atMeasure(14, drawn)[0]),
    );
    const [model] = update(
      session,
      actions.harmonicAnalysisMeasureChosen(3),
      next,
    );
    expect(open(model).eventIndex).toBe(30);
  });
});

describe("onExcerptFailed", () => {
  it("says the stretch could not be drawn and stops waiting for it", () => {
    const failed = open(onExcerptFailed("analysis long 0-15", extracted));
    expect([failed.sheetFailed, failed.awaited]).toEqual([true, undefined]);
  });
});
