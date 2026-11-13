import * as Random from "#core/random.ts";
import { ActionType } from "#state/app/actionType.ts";
import { actions } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import type { Model } from "#state/page/scalesExercise.ts";
import * as ScalesExercise from "#state/page/scalesExercise.ts";
import {
  cMajor,
  gMajor,
  now,
  sessionWith,
  steps,
} from "#state/page/scalesExerciseFixtures.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import { attempt } from "#state/scales/attemptFixtures.ts";
import * as Item from "#state/scales/item.ts";
import * as Level from "#state/scales/level.ts";
import type { Scales } from "#state/scales.ts";
import type { Session } from "#state/session.ts";

function scales(level: number): Scales {
  return { level, levelSetAt: 0, dailyGoal: 3 };
}

const session = sessionWith(scales(2));

const playItem = { kind: "PlayItem", value: "item" } as const;

/** Renders the current item's score, starts it, and lets its playback end, giving the effects of the end. */
function playedWithEffects(model: Model): [Model, readonly Effect[]] {
  const [rendered] = ScalesExercise.update(
    session,
    actions.scalesExerciseScoreLoaded(steps),
    model,
  );
  const [started] = ScalesExercise.update(
    session,
    actions.scalesExerciseStartPressed(),
    rendered,
  );
  return ScalesExercise.onPlaybackEnded(session, started) as [
    Model,
    readonly Effect[],
  ];
}

function played(model: Model): Model {
  return playedWithEffects(model)[0];
}

function next(model: Model): readonly [Model, readonly Effect[]] {
  return ScalesExercise.update(
    session,
    actions.scalesExerciseNextPressed(),
    model,
  );
}

const requestNames = {
  [ActionType.SCALES_EXERCISE_RECORD_SCALE_ATTEMPT_REQUESTED]:
    "RecordScaleAttempt",
  [ActionType.SCALES_EXERCISE_SAVE_SCALES_REQUESTED]: "SaveScales",
  [ActionType.SCALES_EXERCISE_OPEN_ITEM_REQUESTED]: "OpenItem",
  [ActionType.SCALES_EXERCISE_FINISHED_REQUESTED]: "Finished",
} as const;

function effectNames(effects: readonly Effect[]): string[] {
  return effects.flatMap((effect) => {
    if (effect.type !== "dispatch") return [];
    const name = (requestNames as Record<string, string>)[effect.action.type];
    return name === undefined ? [] : [name];
  });
}

function isFinished(model: Model): boolean {
  return model.run?.phase.kind === "Finished";
}

/** A practice sitting of C major for a session with the given attempts. */
function sittingAfter(attempts: readonly Attempt[]): Model {
  return ScalesExercise.init(
    sessionWithAttempts(attempts),
    Random.initialSeed(0),
    { kind: "Practice", value: Item.id(cMajor) },
  )[0];
}

function sessionWithAttempts(attempts: readonly Attempt[]): Session {
  return { ...session, data: { ...session.data, scaleAttempts: attempts } };
}

/** Three good daily attempts of C major on three days before `now`. */
const playedWell = [3, 2, 1].map((day) =>
  attempt("Daily", cMajor, now - day * 24 * 60 * 60 * 1000, 0.95),
);

function press(
  action: Parameters<typeof ScalesExercise.update>[1],
  model: Model,
): Model {
  return ScalesExercise.update(session, action, model)[0];
}

describe("Page.ScalesExercise", () => {
  describe("forItems", () => {
    it("starts with the first item", () => {
      expect(
        ScalesExercise.forItems(playItem, 2, [cMajor, gMajor]).run?.item,
      ).toEqual(cMajor);
    });

    it("has no run when there is nothing to play", () => {
      expect(ScalesExercise.forItems(playItem, 2, []).run).toBeUndefined();
    });

    it("plays a level check's items as level check attempts", () => {
      expect(
        ScalesExercise.forItems({ kind: "LevelCheck" }, 2, [cMajor]).run?.kind,
      ).toBe("LevelCheck");
    });

    it("plays one item on its own as played again", () => {
      expect(ScalesExercise.forItems(playItem, 2, [cMajor]).run?.kind).toBe(
        "Again",
      );
    });
  });

  describe("onPlaybackEnded", () => {
    it("records one attempt", () => {
      expect(
        effectNames(
          playedWithEffects(ScalesExercise.forItems(playItem, 2, [cMajor]))[1],
        ),
      ).toEqual(["RecordScaleAttempt"]);
    });

    it("shows the result", () => {
      expect(
        isFinished(played(ScalesExercise.forItems(playItem, 2, [cMajor]))),
      ).toBe(true);
    });
  });

  describe("update", () => {
    describe("when Next is pressed with more items to play", () => {
      it("goes on to the next item", () => {
        const model = played(
          ScalesExercise.forItems(playItem, 2, [cMajor, gMajor]),
        );
        expect(next(model)[0].run?.item).toEqual(gMajor);
      });

      it("counts the next item's position", () => {
        const model = played(
          ScalesExercise.forItems(playItem, 2, [cMajor, gMajor]),
        );
        expect(next(model)[0].position).toBe(2);
      });

      it("leaves the screen after the last item", () => {
        const model = played(ScalesExercise.forItems(playItem, 2, [cMajor]));
        expect(effectNames(next(model)[1])).toEqual(["Finished"]);
      });
    });

    describe("when Again is pressed", () => {
      it("plays the item again as played again", () => {
        const model = played(ScalesExercise.forItems(playItem, 2, [cMajor]));
        expect(
          press(actions.scalesExerciseAgainPressed(), model).run?.kind,
        ).toBe("Again");
      });

      it("does nothing in a level check", () => {
        const model = played(
          ScalesExercise.forItems({ kind: "LevelCheck" }, 2, [cMajor]),
        );
        expect(
          isFinished(press(actions.scalesExerciseAgainPressed(), model)),
        ).toBe(true);
      });
    });

    describe("when Next is pressed after a level check's last item", () => {
      it("gives the verdict", () => {
        const model = played(
          ScalesExercise.forItems({ kind: "LevelCheck" }, 2, [cMajor]),
        );
        expect(next(model)[0].verdict).not.toBeUndefined();
      });

      it("keeps the attempt of every item for the verdict", () => {
        const model = played(
          ScalesExercise.forItems({ kind: "LevelCheck" }, 2, [cMajor, gMajor]),
        );
        expect(played(next(model)[0]).checkAttempts).toHaveLength(2);
      });
    });

    it("asks to open the item with its score", () => {
      const model = ScalesExercise.forItems(playItem, 2, [cMajor]);
      const [, effects] = ScalesExercise.update(
        session,
        actions.scalesExerciseOpenItemPressed("item"),
        model,
      );
      expect(effectNames(effects)).toEqual(["OpenItem"]);
    });
  });

  describe("a practice sitting", () => {
    it("has three runs for an item not yet played well", () => {
      expect(sittingAfter([]).total).toBe(3);
    });

    it("has one run for an item played well", () => {
      expect(sittingAfter(playedWell).total).toBe(1);
    });

    it("plays the item", () => {
      expect(sittingAfter([]).run?.item).toEqual(cMajor);
    });

    it("records practice attempts", () => {
      expect(sittingAfter([]).run?.kind).toBe("Practice");
    });

    describe("when the next run is started", () => {
      it("plays the item again", () => {
        expect(next(played(sittingAfter([])))[0].run?.item).toEqual(cMajor);
      });

      it("counts the run's position", () => {
        expect(next(played(sittingAfter([])))[0].position).toBe(2);
      });

      it("records it as a practice attempt", () => {
        expect(next(played(sittingAfter([])))[0].run?.kind).toBe("Practice");
      });
    });

    describe("when Once more is pressed after the last run", () => {
      it("adds a run", () => {
        const model = played(sittingAfter(playedWell));
        expect(
          press(actions.scalesExerciseOnceMorePressed(), model).total,
        ).toBe(2);
      });

      it("starts the added run", () => {
        const model = played(sittingAfter(playedWell));
        expect(
          press(actions.scalesExerciseOnceMorePressed(), model).position,
        ).toBe(2);
      });

      it("records it as a practice attempt", () => {
        const model = played(sittingAfter(playedWell));
        expect(
          press(actions.scalesExerciseOnceMorePressed(), model).run?.kind,
        ).toBe("Practice");
      });
    });

    it("ignores Once more before the last run", () => {
      const model = played(sittingAfter([]));
      expect(press(actions.scalesExerciseOnceMorePressed(), model).total).toBe(
        3,
      );
    });
  });

  describe("raisedAfterCheck", () => {
    it("raises the level by one when the check passed", () => {
      expect(
        ScalesExercise.raisedAfterCheck(now, scales(2), {
          passed: true,
          fellShort: [],
        })?.level,
      ).toBe(3);
    });

    it("records when the level was raised", () => {
      expect(
        ScalesExercise.raisedAfterCheck(now, scales(2), {
          passed: true,
          fellShort: [],
        })?.levelSetAt,
      ).toBe(now);
    });

    it("keeps the level when the check failed", () => {
      expect(
        ScalesExercise.raisedAfterCheck(now, scales(2), {
          passed: false,
          fellShort: ["item"],
        }),
      ).toBeUndefined();
    });

    it("never raises the level above the highest", () => {
      expect(
        ScalesExercise.raisedAfterCheck(now, scales(Level.highest), {
          passed: true,
          fellShort: [],
        }),
      ).toBeUndefined();
    });
  });
});
