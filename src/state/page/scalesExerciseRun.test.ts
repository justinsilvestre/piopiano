import {
  cMajor,
  now,
  sessionWith,
  steps,
} from "#state/page/scalesExerciseFixtures.ts";
import type { Run } from "#state/page/scalesExerciseRun.ts";
import * as ScalesExerciseRun from "#state/page/scalesExerciseRun.ts";

const rendering = ScalesExerciseRun.fresh(0, "Practice", cMajor);

const ready = ScalesExerciseRun.loaded(steps, rendering);

const playing = ScalesExerciseRun.begin(sessionWith(undefined), ready)[0];

const finished = ScalesExerciseRun.finish(now, playing)?.[0] ?? playing;

function attemptKindOf(run: Run) {
  return ScalesExerciseRun.finish(now, run)?.[1]("attempt").kind;
}

describe("Page.ScalesExerciseRun", () => {
  describe("phases", () => {
    it("a fresh run waits for its score to render", () => {
      expect(rendering.phase.kind).toBe("Rendering");
    });

    it("a rendered run is ready", () => {
      expect(ready.phase.kind).toBe("Ready");
    });

    it("a ready run starts playing", () => {
      expect(playing.phase.kind).toBe("Playing");
    });

    it("a run still rendering does not start", () => {
      expect(
        ScalesExerciseRun.begin(sessionWith(undefined), rendering)[0].phase
          .kind,
      ).toBe("Rendering");
    });

    it("a played run finishes", () => {
      expect(finished.phase.kind).toBe("Finished");
    });

    it("a run that is not playing cannot finish", () => {
      expect(ScalesExerciseRun.finish(now, ready)).toBeUndefined();
    });

    it("a stopped run is ready again", () => {
      expect(ScalesExerciseRun.stop(playing).phase.kind).toBe("Ready");
    });

    it("a finished run played again is ready", () => {
      expect(ScalesExerciseRun.again(finished).phase.kind).toBe("Ready");
    });

    it("a run played again keeps the score's steps", () => {
      expect(ScalesExerciseRun.again(finished).steps).toEqual(steps);
    });
  });

  describe("attemptKind", () => {
    it("is a level check in a level check", () => {
      expect(ScalesExerciseRun.attemptKind({ kind: "LevelCheck" })).toBe(
        "LevelCheck",
      );
    });

    it("is again for one item played on its own", () => {
      expect(
        ScalesExerciseRun.attemptKind({ kind: "PlayItem", value: "item" }),
      ).toBe("Again");
    });

    it("is practice in a practice sitting", () => {
      expect(
        ScalesExerciseRun.attemptKind({ kind: "Practice", value: "item" }),
      ).toBe("Practice");
    });
  });

  describe("finish", () => {
    it("records the run's kind", () => {
      expect(attemptKindOf(playing)).toBe("Practice");
    });

    it("records a replay after the score was shown as played again", () => {
      const replaying = ScalesExerciseRun.begin(
        sessionWith(undefined),
        ScalesExerciseRun.again(finished),
      )[0];
      expect(attemptKindOf(replaying)).toBe("Again");
    });

    it("records the level the run was played at", () => {
      expect(ScalesExerciseRun.finish(now, playing)?.[1]("attempt").level).toBe(
        0,
      );
    });
  });
});
