import {
  chord,
  graced,
  lasting,
  note,
  ornamented,
  rest,
  step,
  tied,
} from "#state/fixtures.ts";
import * as Engine from "#state/practice/engine.ts";
import type { Step } from "#state/score/step.ts";

const untimed = { kind: "Untimed" } as const satisfies Engine.Timing;

function at(millis: number) {
  return { kind: "Timed", value: millis } as const satisfies Engine.Timing;
}

/** The engine after the key is struck. */
function pressed(
  timing: Engine.Timing,
  midi: number,
  engine: Engine.Engine,
): Engine.Engine {
  return Engine.noteOn(timing, midi, engine)[0];
}

/** What striking the key amounted to. */
function eventOf(
  timing: Engine.Timing,
  midi: number,
  engine: Engine.Engine,
): Engine.Event {
  return Engine.noteOn(timing, midi, engine)[1];
}

const twoSteps: readonly Step[] = [
  step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]),
  step(1, 0.25, [note("RightHand", 62)]),
];

/** One step with a right-hand chord. */
const handChord: readonly Step[] = [step(0, 0, chord("RightHand", [60, 64]))];

/** A right-hand half note held over a second left-hand quarter note. */
const heldOver: readonly Step[] = [
  step(0, 0, [lasting(0.5, "RightHand", 60), note("LeftHand", 48)]),
  step(1, 0.25, [note("LeftHand", 50)]),
];

/** The engine waiting at the second step of `heldOver`, the right hand's note still sounding. */
function atHeldOverSecondStep(): Engine.Engine {
  return pressed(
    untimed,
    48,
    pressed(untimed, 60, Engine.start("Both", heldOver)),
  );
}

describe("Practice.Engine", () => {
  describe("when started", () => {
    it("waits at the first step for the chosen hands' keys", () => {
      expect(Engine.pendingMidis(Engine.start("Both", twoSteps))).toEqual([
        48, 60,
      ]);
    });

    it("skips leading rests", () => {
      const engine = Engine.start("Both", [
        rest(0, 0),
        step(1, 0.25, [note("RightHand", 60)]),
      ]);
      expect(Engine.currentStep(engine)?.index).toEqual(1);
    });

    it("skips steps that only hold tied notes", () => {
      const engine = Engine.start("Both", [
        step(0, 0, [tied("RightHand", 60)]),
        step(1, 0.5, [note("RightHand", 62)]),
      ]);
      expect(Engine.pendingMidis(engine)).toEqual([62]);
    });

    it("is finished at once when no step requires a key", () => {
      expect(Engine.isFinished(Engine.start("Both", [rest(0, 0)]))).toEqual(
        true,
      );
    });

    it("has no accuracy yet", () => {
      expect(Engine.accuracy(Engine.start("Both", twoSteps))).toEqual(
        undefined,
      );
    });
  });

  describe("when the right key is played", () => {
    it("advances to the next step", () => {
      expect(eventOf(untimed, 60, Engine.start("RightOnly", twoSteps))).toEqual(
        {
          kind: "Advanced",
          from: 0,
          to: 1,
          passed: twoSteps.slice(0, 1),
        },
      );
    });

    it("finishes after the last step", () => {
      const engine = pressed(untimed, 60, Engine.start("RightOnly", twoSteps));
      expect(eventOf(untimed, 62, engine)).toEqual({
        kind: "Finished",
        accuracy: 1,
        wrongCount: 0,
        stepsCompleted: 2,
        hands: "RightOnly",
        mistakes: [],
      });
    });

    it("reports a chord in progress until every key is down", () => {
      expect(eventOf(untimed, 60, Engine.start("Both", twoSteps))).toEqual({
        kind: "ChordInProgress",
      });
    });

    it("completes a chord regardless of key order", () => {
      const engine = pressed(untimed, 48, Engine.start("Both", twoSteps));
      expect(eventOf(untimed, 60, engine)).toEqual({
        kind: "Advanced",
        from: 0,
        to: 1,
        passed: twoSteps.slice(0, 1),
      });
    });

    it("passes over intervening rests in one advance", () => {
      const engine = Engine.start("Both", [
        step(0, 0, chord("RightHand", [60])),
        rest(1, 0.25),
        rest(2, 0.5),
        step(3, 0.75, chord("RightHand", [62])),
      ]);
      expect(eventOf(untimed, 60, engine)).toEqual({
        kind: "Advanced",
        from: 0,
        to: 3,
        passed: [
          step(0, 0, chord("RightHand", [60])),
          rest(1, 0.25),
          rest(2, 0.5),
        ],
      });
    });
  });

  describe("when a wrong key is played", () => {
    it("reports the wrong note", () => {
      expect(eventOf(untimed, 61, Engine.start("Both", twoSteps))).toEqual({
        kind: "WrongNote",
        value: 61,
      });
    });

    it("does not advance", () => {
      const engine = pressed(untimed, 61, Engine.start("Both", twoSteps));
      expect(Engine.pendingMidis(engine)).toEqual([48, 60]);
    });

    it("lowers the accuracy", () => {
      const engine = pressed(
        untimed,
        60,
        pressed(untimed, 61, Engine.start("RightOnly", twoSteps)),
      );
      expect(Engine.accuracy(engine)).toEqual(0.5);
    });

    it("reports the run's wrong keys by step when finished", () => {
      const engine = pressed(
        untimed,
        63,
        pressed(
          untimed,
          60,
          pressed(
            untimed,
            61,
            pressed(untimed, 61, Engine.start("RightOnly", twoSteps)),
          ),
        ),
      );
      expect(Engine.mistakes(engine)).toEqual([
        { step: 0, wrong: [61, 61], missed: [] },
        { step: 1, wrong: [63], missed: [] },
      ]);
    });

    it("identifies the step by its index", () => {
      const later = twoSteps.map((given) => ({
        ...given,
        index: given.index + 4,
      }));
      const engine = pressed(untimed, 61, Engine.start("RightOnly", later));
      expect(Engine.mistakes(engine)).toEqual([
        { step: 4, wrong: [61], missed: [] },
      ]);
    });

    it("ignores a repeated correct key within a chord", () => {
      const engine = pressed(untimed, 60, Engine.start("Both", twoSteps));
      expect(eventOf(untimed, 60, engine)).toEqual({ kind: "ChordInProgress" });
    });
  });

  describe("when chord keys are timed", () => {
    const finishedChord = {
      kind: "Finished",
      accuracy: 1,
      wrongCount: 0,
      stepsCompleted: 1,
      hands: "RightOnly",
      mistakes: [],
    };

    it("completes a chord whose keys arrive close together", () => {
      const engine = pressed(at(0), 60, Engine.start("RightOnly", handChord));
      expect(eventOf(at(150), 64, engine)).toEqual(finishedChord);
    });

    it("completes a chord whose first key is held however long before the rest", () => {
      const engine = pressed(at(0), 60, Engine.start("RightOnly", handChord));
      expect(eventOf(at(5000), 64, engine)).toEqual(finishedChord);
    });

    it("completes a chord whose first key was let go just before the rest", () => {
      const engine = Engine.noteOff(
        at(50),
        60,
        pressed(at(0), 60, Engine.start("RightOnly", handChord)),
      );
      expect(eventOf(at(200), 64, engine)).toEqual(finishedChord);
    });

    it("does not complete a chord whose first key was let go long before the rest", () => {
      const engine = Engine.noteOff(
        at(50),
        60,
        pressed(at(0), 60, Engine.start("RightOnly", handChord)),
      );
      expect(eventOf(at(500), 64, engine)).toEqual({
        kind: "ChordInProgress",
      });
    });

    it("waits again for a key let go too long before the rest", () => {
      const engine = Engine.noteOff(
        at(50),
        60,
        pressed(at(0), 60, Engine.start("RightOnly", handChord)),
      );
      expect(Engine.pendingMidis(pressed(at(500), 64, engine))).toEqual([60]);
    });

    it("keeps a held key however long ago it was struck", () => {
      const engine = pressed(at(0), 60, Engine.start("RightOnly", handChord));
      expect(Engine.playedMidis(Engine.expire(5000, engine))).toEqual([60]);
    });

    it("forgets a key once the window has passed after it was let go", () => {
      const engine = Engine.noteOff(
        at(50),
        60,
        pressed(at(0), 60, Engine.start("RightOnly", handChord)),
      );
      expect(Engine.playedMidis(Engine.expire(500, engine))).toEqual([]);
    });

    it("keeps a key let go within the window", () => {
      const engine = Engine.noteOff(
        at(400),
        60,
        pressed(at(0), 60, Engine.start("RightOnly", handChord)),
      );
      expect(Engine.playedMidis(Engine.expire(500, engine))).toEqual([60]);
    });

    it("keeps untimed keys however long ago they were played", () => {
      const engine = pressed(untimed, 60, Engine.start("RightOnly", handChord));
      expect(Engine.playedMidis(Engine.expire(500, engine))).toEqual([60]);
    });

    it("keeps untimed keys after they are let go", () => {
      const engine = Engine.noteOff(
        at(0),
        60,
        pressed(untimed, 60, Engine.start("RightOnly", handChord)),
      );
      expect(Engine.playedMidis(Engine.expire(500, engine))).toEqual([60]);
    });

    it("requires the notes of both hands at a step to be played together", () => {
      const engine = Engine.noteOff(
        at(50),
        60,
        pressed(at(0), 60, Engine.start("Both", twoSteps)),
      );
      expect(eventOf(at(500), 48, engine)).toEqual({ kind: "ChordInProgress" });
    });

    it("counts a replayed chord key as correct only once", () => {
      const letGo = Engine.noteOff(
        at(50),
        60,
        pressed(
          at(0),
          60,
          pressed(untimed, 61, Engine.start("RightOnly", handChord)),
        ),
      );
      const engine = pressed(at(500), 64, letGo);
      expect(eventOf(at(550), 60, engine)).toEqual({
        kind: "Finished",
        accuracy: 2 / 3,
        wrongCount: 1,
        stepsCompleted: 1,
        hands: "RightOnly",
        mistakes: [{ step: 0, wrong: [61], missed: [] }],
      });
    });
  });

  describe("when the user struggles with a step", () => {
    /** The engine after two wrong notes near the left hand's key. */
    function strugglingLeft(): Engine.Engine {
      return pressed(
        untimed,
        46,
        pressed(untimed, 47, Engine.start("Both", twoSteps)),
      );
    }

    it("offers no hint after a single wrong note", () => {
      const engine = pressed(untimed, 61, Engine.start("Both", twoSteps));
      expect(Engine.hints([], engine)).toEqual([]);
    });

    it("offers a hint for the hand whose keys the wrong notes were nearest", () => {
      expect(Engine.hints([], strugglingLeft())).toEqual([
        { hand: "LeftHand", midis: [48], held: [], otherHandHeld: [] },
      ]);
    });

    it("shows the keys held near that hand on its hint", () => {
      expect(
        Engine.hints([46], strugglingLeft()).map((hint) => hint.held),
      ).toEqual([[46]]);
    });

    it("leaves the keys held for the other hand off a hand's hint", () => {
      expect(Engine.hints([60, 46], strugglingLeft())).toEqual([
        { hand: "LeftHand", midis: [48], held: [46], otherHandHeld: [] },
      ]);
    });

    it("shows a held key only on the hint of the hand it lies nearest to", () => {
      let engine = Engine.start("Both", [
        step(0, 0, [
          ...chord("LeftHand", [55, 60, 62]),
          ...chord("RightHand", [65, 74]),
        ]),
      ]);
      for (const midi of [66, 64, 59, 58])
        engine = pressed(untimed, midi, engine);
      expect(
        Engine.hints([59], engine).map((hint) => [hint.hand, hint.held]),
      ).toEqual([
        ["RightHand", []],
        ["LeftHand", [59]],
      ]);
    });

    it("offers a hint for each hand that struggles", () => {
      const engine = pressed(
        untimed,
        63,
        pressed(untimed, 61, strugglingLeft()),
      );
      expect(Engine.hints([], engine).map((hint) => hint.hand)).toEqual([
        "RightHand",
        "LeftHand",
      ]);
    });

    it("does not combine wrong notes near different hands", () => {
      const engine = pressed(
        untimed,
        61,
        pressed(untimed, 47, Engine.start("Both", twoSteps)),
      );
      expect(Engine.hints([], engine)).toEqual([]);
    });

    it("keeps a hand's hint hidden while that hand holds its keys", () => {
      const engine = Engine.expire(5000, pressed(at(0), 48, strugglingLeft()));
      expect(Engine.hints([], engine)).toEqual([]);
    });

    it("shows a hand's hint again after that hand's keys were let go too long ago", () => {
      const engine = Engine.expire(
        500,
        Engine.noteOff(at(50), 48, pressed(at(0), 48, strugglingLeft())),
      );
      expect(Engine.hints([], engine).map((hint) => hint.hand)).toEqual([
        "LeftHand",
      ]);
    });

    it("drops the hints once the wrong notes are forgotten", () => {
      const engine = Engine.forgetWrongNotes(
        pressed(
          untimed,
          63,
          pressed(untimed, 61, Engine.start("Both", twoSteps)),
        ),
      );
      expect(Engine.hints([], engine)).toEqual([]);
    });

    it("needs as many wrong notes as before to offer a hint again after forgetting", () => {
      const forgotten = Engine.forgetWrongNotes(
        pressed(
          untimed,
          63,
          pressed(untimed, 61, Engine.start("Both", twoSteps)),
        ),
      );
      expect(Engine.hints([], pressed(untimed, 61, forgotten))).toEqual([]);
    });

    it("keeps counting forgotten wrong notes against the accuracy", () => {
      const engine = pressed(
        untimed,
        60,
        Engine.forgetWrongNotes(
          pressed(untimed, 61, Engine.start("RightOnly", twoSteps)),
        ),
      );
      expect(Engine.accuracy(engine)).toEqual(0.5);
    });

    it("drops a hand's hint once that hand has played its keys", () => {
      const engine = pressed(untimed, 48, strugglingLeft());
      expect(Engine.hints([], engine)).toEqual([]);
    });
  });

  describe("when a note from an earlier step is still sounding", () => {
    it("does not count a note that ended before a repeat sign sent the music back", () => {
      const engine = Engine.noteOn(
        untimed,
        64,
        Engine.jumpTo(
          2,
          Engine.start("Both", [
            step(0, 0, [note("RightHand", 60)]),
            step(1, 0.25, [lasting(0.75, "RightHand", 64)]),
            { ...step(2, 0, [note("LeftHand", 48)]), performedAt: 1 },
          ]),
        ),
      );
      expect(engine[1]).toEqual({ kind: "WrongNote", value: 64 });
    });

    it("ignores that key being struck again", () => {
      expect(eventOf(untimed, 60, atHeldOverSecondStep())).toEqual({
        kind: "Ignored",
      });
    });

    it("does not count striking it again against the accuracy", () => {
      expect(
        Engine.accuracy(pressed(untimed, 60, atHeldOverSecondStep())),
      ).toEqual(1);
    });

    it("leaves that key off the hints", () => {
      const engine = pressed(
        untimed,
        47,
        pressed(untimed, 49, atHeldOverSecondStep()),
      );
      expect(Engine.hints([60, 47], engine)).toEqual([
        { hand: "LeftHand", midis: [50], held: [47], otherHandHeld: [] },
      ]);
    });

    it("still requires it when the step strikes it anew", () => {
      const engine = pressed(
        untimed,
        60,
        Engine.start("Both", [
          step(0, 0, [lasting(0.5, "RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 60)]),
        ]),
      );
      expect(eventOf(untimed, 60, engine)).toEqual({
        kind: "Finished",
        accuracy: 1,
        wrongCount: 0,
        stepsCompleted: 2,
        hands: "Both",
        mistakes: [],
      });
    });
  });

  describe("when a note is marked with an ornament", () => {
    const trilled: readonly Step[] = [
      step(0, 0, [ornamented("Trill", note("RightHand", 60))]),
      step(1, 0.25, [note("RightHand", 64)]),
    ];
    const plain: readonly Step[] = [
      step(0, 0, [note("RightHand", 60)]),
      step(1, 0.25, [note("RightHand", 64)]),
    ];

    it("ignores its upper neighbor struck before the main note", () => {
      expect(eventOf(untimed, 61, Engine.start("Both", trilled))).toEqual({
        kind: "Ignored",
      });
    });

    it("still completes the step with the main note after the upper neighbor", () => {
      const engine = pressed(untimed, 61, Engine.start("Both", trilled));
      expect(eventOf(untimed, 60, engine).kind).toEqual("Advanced");
    });

    it("ignores its ornament keys struck at the next step", () => {
      const engine = pressed(untimed, 60, Engine.start("Both", trilled));
      expect(eventOf(untimed, 62, engine)).toEqual({ kind: "Ignored" });
    });

    it("counts a key on the other side of the main note as wrong", () => {
      expect(eventOf(untimed, 59, Engine.start("Both", trilled))).toEqual({
        kind: "WrongNote",
        value: 59,
      });
    });

    it("counts a neighbor of a plain note at the next step as wrong", () => {
      const engine = pressed(untimed, 60, Engine.start("Both", plain));
      expect(eventOf(untimed, 61, engine)).toEqual({
        kind: "WrongNote",
        value: 61,
      });
    });
  });

  describe("when grace notes lead into a note", () => {
    /** A G4, then an eighth A4 led into by a grace B4 over a left-hand chord of F♯3 and C4 led into by a grace E3, then a G4. */
    const steps: readonly Step[] = [
      step(0, 0, [note("RightHand", 67)]),
      step(1, 0.25, [
        graced([71], lasting(0.125, "RightHand", 69)),
        ...chord("LeftHand", [54, 60]).map((each) => graced([52], each)),
      ]),
      step(2, 0.375, [note("RightHand", 67)]),
    ];

    function afterPresses(midis: readonly number[]) {
      let engine = Engine.start("Both", steps);
      for (const midi of midis) engine = pressed(untimed, midi, engine);
      return engine;
    }

    it("ignores the grace key struck before the note", () => {
      expect(eventOf(untimed, 71, afterPresses([67]))).toEqual({
        kind: "Ignored",
      });
    });

    it("ignores the grace key struck together with the note", () => {
      expect(eventOf(untimed, 71, afterPresses([67, 69]))).toEqual({
        kind: "Ignored",
      });
    });

    it("ignores a left-hand grace key", () => {
      expect(eventOf(untimed, 52, afterPresses([67]))).toEqual({
        kind: "Ignored",
      });
    });

    it("completes the step with the note's own keys after the grace key", () => {
      expect(eventOf(untimed, 60, afterPresses([67, 71, 69, 54])).kind).toEqual(
        "Advanced",
      );
    });

    it("ignores the grace key at the step where the note ends", () => {
      expect(eventOf(untimed, 71, afterPresses([67, 69, 54, 60]))).toEqual({
        kind: "Ignored",
      });
    });

    it("counts the grace key as wrong at the step before the note", () => {
      expect(eventOf(untimed, 71, afterPresses([]))).toEqual({
        kind: "WrongNote",
        value: 71,
      });
    });

    it("ignores a grace key written at the end of a measure, struck before the next note", () => {
      const endOfMeasure = [
        step(0, 0, [graced([74], note("RightHand", 67))]),
        step(1, 0.25, [note("RightHand", 72)]),
      ];
      const engine = pressed(untimed, 67, Engine.start("Both", endOfMeasure));
      expect(eventOf(untimed, 74, engine)).toEqual({ kind: "Ignored" });
    });
  });

  describe("when an ornament shares keys with the notes next to it", () => {
    /** A D, a trilled C, the given note, an F, and a G, all quarter notes in the right hand. */
    function trillBetween(next: number): readonly Step[] {
      return [
        step(0, 0, [note("RightHand", 62)]),
        step(1, 0.25, [ornamented("Trill", note("RightHand", 60))]),
        step(2, 0.5, [note("RightHand", next)]),
        step(3, 0.75, [note("RightHand", 65)]),
        step(4, 1, [note("RightHand", 67)]),
      ];
    }

    function afterPresses(midis: readonly number[], steps: readonly Step[]) {
      let engine = Engine.start("Both", steps);
      for (const midi of midis) engine = pressed(untimed, midi, engine);
      return engine;
    }

    it("ignores a trill begun on the note before's key", () => {
      expect(
        eventOf(untimed, 62, afterPresses([62], trillBetween(64))),
      ).toEqual({ kind: "Ignored" });
    });

    it("takes the next note's key as that note even while the trill goes on", () => {
      expect(
        eventOf(untimed, 62, afterPresses([62, 60], trillBetween(62))).kind,
      ).toEqual("Advanced");
    });

    it("ignores the rest of the trill once its key has completed the next note", () => {
      expect(
        eventOf(untimed, 60, afterPresses([62, 60, 62], trillBetween(62))),
      ).toEqual({ kind: "Ignored" });
    });

    it("ignores the next note struck again after the trill", () => {
      expect(
        eventOf(untimed, 62, afterPresses([62, 60, 62, 60], trillBetween(62))),
      ).toEqual({ kind: "Ignored" });
    });

    it("ignores the rest of the trill when the next note repeats the trilled note", () => {
      expect(
        eventOf(untimed, 62, afterPresses([62, 60, 62, 60], trillBetween(60))),
      ).toEqual({ kind: "Ignored" });
    });

    it("still takes the note after the trill when the trill keys go on", () => {
      expect(
        eventOf(untimed, 65, afterPresses([62, 60, 62, 60], trillBetween(62)))
          .kind,
      ).toEqual("Advanced");
    });

    it("ignores the rest of a turn once its lower key has completed the next note", () => {
      const steps = [
        step(0, 0, [ornamented("Turn", note("RightHand", 60))]),
        step(1, 0.25, [note("RightHand", 59)]),
        step(2, 0.5, [note("RightHand", 64)]),
      ];
      expect(eventOf(untimed, 62, afterPresses([62, 60, 59], steps))).toEqual({
        kind: "Ignored",
      });
    });

    it("counts the trill's keys as wrong again once another key is struck", () => {
      expect(
        eventOf(untimed, 60, afterPresses([62, 60, 62, 65], trillBetween(62))),
      ).toEqual({ kind: "WrongNote", value: 60 });
    });
  });

  describe("when practicing one hand", () => {
    it("requires only that hand's keys", () => {
      expect(Engine.pendingMidis(Engine.start("LeftOnly", twoSteps))).toEqual([
        48,
      ]);
    });

    it("finishes when that hand has no more notes", () => {
      expect(eventOf(untimed, 48, Engine.start("LeftOnly", twoSteps))).toEqual({
        kind: "Finished",
        accuracy: 1,
        wrongCount: 0,
        stepsCompleted: 1,
        hands: "LeftOnly",
        mistakes: [],
      });
    });

    describe("and the other hand's keys are struck", () => {
      /** A right-hand note over a left-hand half note, a left-hand note alone, and a step in both hands. */
      const handsInTurn: readonly Step[] = [
        step(0, 0, [note("RightHand", 60), lasting(0.5, "LeftHand", 48)]),
        step(1, 0.25, [note("LeftHand", 50)]),
        step(2, 0.5, [note("RightHand", 64), note("LeftHand", 52)]),
      ];

      /** The engine practicing the right hand, waiting at the last step of `handsInTurn`. */
      function atLastStep(): Engine.Engine {
        return pressed(untimed, 60, Engine.start("RightOnly", handsInTurn));
      }

      it("ignores a key the other hand plays at the current step", () => {
        expect(
          eventOf(untimed, 48, Engine.start("RightOnly", handsInTurn)),
        ).toEqual({ kind: "Ignored" });
      });

      it("does not count it towards the accuracy", () => {
        expect(
          Engine.accuracy(
            pressed(untimed, 48, Engine.start("RightOnly", handsInTurn)),
          ),
        ).toEqual(undefined);
      });

      it("keeps waiting for the practiced hand's keys", () => {
        expect(
          Engine.pendingMidis(
            pressed(untimed, 48, Engine.start("RightOnly", handsInTurn)),
          ),
        ).toEqual([60]);
      });

      it("ignores a key the other hand plays between the practiced hand's steps", () => {
        expect(eventOf(untimed, 50, atLastStep())).toEqual({ kind: "Ignored" });
      });

      it("ignores a key the other hand plays at the practiced hand's previous step", () => {
        expect(eventOf(untimed, 48, atLastStep())).toEqual({ kind: "Ignored" });
      });

      it("ignores a key of a note the other hand still holds", () => {
        const engine = pressed(
          untimed,
          62,
          pressed(
            untimed,
            60,
            Engine.start("RightOnly", [
              step(0, 0, [note("RightHand", 60), lasting(1, "LeftHand", 48)]),
              step(1, 0.25, [note("RightHand", 62)]),
              step(2, 0.5, [note("RightHand", 64)]),
            ]),
          ),
        );
        expect(eventOf(untimed, 48, engine)).toEqual({ kind: "Ignored" });
      });

      it("counts a key the other hand played before the practiced hand's previous step as wrong", () => {
        const engine = pressed(
          untimed,
          60,
          Engine.start("RightOnly", [
            step(0, 0, [note("LeftHand", 47)]),
            step(1, 0.25, [note("RightHand", 60)]),
            step(2, 0.5, [note("RightHand", 62)]),
          ]),
        );
        expect(eventOf(untimed, 47, engine)).toEqual({
          kind: "WrongNote",
          value: 47,
        });
      });

      it("counts a key neither hand plays as wrong", () => {
        expect(eventOf(untimed, 49, atLastStep())).toEqual({
          kind: "WrongNote",
          value: 49,
        });
      });

      describe("and a hint is showing", () => {
        /** The engine practicing the right hand at the first step of `handsInTurn`, after two wrong notes near it. */
        function strugglingRight(): Engine.Engine {
          return pressed(
            untimed,
            62,
            pressed(untimed, 61, Engine.start("RightOnly", handsInTurn)),
          );
        }

        it("shows a held key of the other hand as the other hand's", () => {
          expect(
            Engine.hints([48], strugglingRight()).map(
              (hint) => hint.otherHandHeld,
            ),
          ).toEqual([[48]]);
        });

        it("does not show a held key of the other hand as held by the practiced hand", () => {
          expect(
            Engine.hints([48], strugglingRight()).map((hint) => hint.held),
          ).toEqual([[]]);
        });

        it("does not show a held key neither hand plays as the other hand's", () => {
          expect(
            Engine.hints([49], strugglingRight()).map(
              (hint) => hint.otherHandHeld,
            ),
          ).toEqual([[]]);
        });

        it("leaves a key still sounding from the practiced hand's earlier step off the hint", () => {
          const engine = pressed(
            untimed,
            66,
            pressed(
              untimed,
              65,
              pressed(
                untimed,
                60,
                Engine.start("RightOnly", [
                  step(0, 0, [lasting(0.5, "RightHand", 60)]),
                  step(1, 0.25, [note("RightHand", 64), note("LeftHand", 60)]),
                ]),
              ),
            ),
          );
          expect(Engine.hints([60], engine)).toEqual([
            { hand: "RightHand", midis: [64], held: [], otherHandHeld: [] },
          ]);
        });
      });
    });
  });

  describe("when jumping to a step", () => {
    it("waits at the first requiring step from there", () => {
      const engine = Engine.jumpTo(
        2,
        Engine.start("Both", [
          ...twoSteps,
          rest(2, 0.5),
          step(3, 0.75, chord("LeftHand", [50])),
        ]),
      );
      expect(Engine.pendingMidis(engine)).toEqual([50]);
    });

    it("ignores keys once finished", () => {
      const engine = Engine.jumpTo(5, Engine.start("Both", twoSteps));
      expect(eventOf(untimed, 60, engine)).toEqual({ kind: "Ignored" });
    });
  });
});
