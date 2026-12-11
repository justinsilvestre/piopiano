import { range } from "#core/basics.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import { note, step } from "#state/fixtures.ts";
import type { Piece as PieceRecord } from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import type { Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import { draggedRange } from "#state/page/pieceMeasureDrag.ts";
import { sessionWith } from "#state/page/scalesExerciseFixtures.ts";

const session = sessionWith(undefined);

const piece: PieceRecord = {
  id: "piece",
  title: "Piece",
  composer: "",
  arranger: "",
  genre: undefined,
  period: undefined,
  fileName: "",
  musicXml: "<score-partwise/>",
  chosenKey: undefined,
  filledByAssistant: [],
  addedAt: 0,
  lastOpenedAt: 0,
  edition: undefined,
};

/** Four measures of four quarter notes in the right hand, opened in Learn mode. */
function loaded(): Model {
  const steps = range(0, 15).map((index) =>
    step(index, index * 0.25, [note("RightHand", 60 + (index % 12))]),
  );
  return modelAfter(
    [
      actions.pieceScoreLoaded({
        steps,
        measures: [],
        firstMeasure: 1,
        lastMeasure: 4,
      }),
      actions.pieceModeChosen("Learn"),
    ],
    Piece.init(piece),
  );
}

function modelAfter(actionsToSend: readonly AppAction[], model: Model): Model {
  return actionsToSend.reduce(
    (current, action) => Piece.update(session, action, current)[0],
    model,
  );
}

function effectsAfter(actionsToSend: readonly AppAction[], model: Model) {
  const before = modelAfter(actionsToSend.slice(0, -1), model);
  const last = actionsToSend[actionsToSend.length - 1];
  return last === undefined ? [] : Piece.update(session, last, before)[1];
}

describe("draggedRange", () => {
  it("runs from the pressed measure to the one reached when dragging forward", () => {
    expect(draggedRange(2, 5)).toEqual([2, 5]);
  });

  it("runs from the measure reached to the pressed one when dragging backward", () => {
    expect(draggedRange(5, 2)).toEqual([2, 5]);
  });

  it("covers one measure when the drag stays within it", () => {
    expect(draggedRange(3, 3)).toEqual([3, 3]);
  });
});

describe("Piece", () => {
  describe("when measures are dragged across", () => {
    const dragged = () =>
      modelAfter(
        [actions.pieceMeasureDragStarted(), actions.pieceMeasuresDragged(4, 2)],
        loaded(),
      );

    it("makes them a temporary range", () => {
      expect(dragged().temporaryRange).toEqual([2, 4]);
    });

    it("places the cursor at their start", () => {
      expect(dragged().cursor).toBe(4);
    });

    it("keeps the mode", () => {
      expect(dragged().mode).toBe("Learn");
    });

    it("leaves no section selected", () => {
      expect(
        modelAfter(
          [
            actions.pieceSectionSelected("whole"),
            actions.pieceMeasuresDragged(2, 3),
          ],
          loaded(),
        ).selectedSectionId,
      ).toBeUndefined();
    });

    it("ends picking a range", () => {
      expect(
        modelAfter(
          [actions.pieceRangePickStarted(), actions.pieceMeasuresDragged(2, 3)],
          loaded(),
        ).rangePick,
      ).toEqual({ kind: "NotPicking" });
    });

    it("closes the section offer", () => {
      expect(
        modelAfter(
          [
            actions.pieceMeasuresDragged(2, 2),
            actions.pieceMeasureTapped(4, undefined),
            actions.pieceMeasuresDragged(1, 1),
          ],
          loaded(),
        ).sectionOffer,
      ).toBeUndefined();
    });
  });

  describe("when a drag starts during a run", () => {
    it("stops the run", () => {
      expect(
        modelAfter(
          [actions.pieceStartPressed(), actions.pieceMeasureDragStarted()],
          loaded(),
        ).activity,
      ).toEqual({ kind: "Idle" });
    });

    it("stops its sounds", () => {
      expect(
        effectsAfter(
          [actions.pieceStartPressed(), actions.pieceMeasureDragStarted()],
          loaded(),
        ),
      ).toEqual([SoundEffect.stopSounds()]);
    });
  });

  describe("when measures are dragged across while dividing a section", () => {
    it("leaves the range as it was", () => {
      const section = Section.wholePiece("whole", 1, 4);
      expect(
        modelAfter(
          [
            actions.pieceDividePressed(section),
            actions.pieceMeasuresDragged(2, 3),
          ],
          loaded(),
        ).temporaryRange,
      ).toBeUndefined();
    });
  });
});
