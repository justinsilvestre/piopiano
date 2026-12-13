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
import * as Engine from "#state/play/engine.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";

function config(hands: Hands) {
  return {
    hands,
    matchWindow: 0.2,
    timingTolerance: 0.1,
  } satisfies Engine.Config;
}

/** Two right-hand quarter notes due at 1 and 1.5 seconds. */
const twoSteps = [
  [step(0, 0, [note("RightHand", 60)]), 1.0],
  [step(1, 0.25, [note("RightHand", 62)]), 1.5],
] as const satisfies readonly (readonly [Step, number])[];

/**
 * A right-hand C trilled for a half note over two left-hand quarter notes, due at 1 and 1.5 seconds,
 * and then a step in both hands due at 2 seconds, where the trilled note ends.
 */
const trilledHalfNote = [
  [
    step(0, 0, [
      ornamented("Trill", lasting(0.5, "RightHand", 60)),
      note("LeftHand", 48),
    ]),
    1.0,
  ],
  [step(1, 0.25, [note("LeftHand", 50)]), 1.5],
  [step(2, 0.5, [note("RightHand", 64), note("LeftHand", 52)]), 2.0],
] as const satisfies readonly (readonly [Step, number])[];

function startBoth(timedSteps: readonly (readonly [Step, number])[]) {
  return Engine.start(config("Both"), timedSteps);
}

function strike(
  presses: readonly (readonly [number, number])[],
  engine: Engine.Engine,
): Engine.Engine {
  let current = engine;
  for (const [seconds, midi] of presses)
    current = Engine.noteOn(seconds, midi, current)[0];
  return current;
}

function eventOf(
  seconds: number,
  midi: number,
  engine: Engine.Engine,
): Engine.Event {
  return Engine.noteOn(seconds, midi, engine)[1];
}

function stepOf(event: Engine.Event): number | undefined {
  switch (event.kind) {
    case "Correct":
      return event.step;
    case "Wrong":
      return event.step;
    case "Ignored":
      return undefined;
  }
}

function summaryAfter(
  presses: readonly (readonly [number, number])[],
  steps: readonly (readonly [Step, number])[],
): Engine.Summary {
  return Engine.finish(strike(presses, startBoth(steps)));
}

describe("Play.Engine", () => {
  describe("when a required key is struck", () => {
    it("within the timing tolerance, marks it correct and in time", () => {
      expect(eventOf(1.05, 60, startBoth(twoSteps))).toEqual({
        kind: "Correct",
        step: 0,
        midi: 60,
        inTime: true,
      });
    });

    it("within the match window but outside the tolerance, marks it correct and not in time", () => {
      expect(eventOf(0.85, 60, startBoth(twoSteps))).toEqual({
        kind: "Correct",
        step: 0,
        midi: 60,
        inTime: false,
      });
    });

    it("within the windows of two steps, gives it to the nearer one", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 60)]), 1.3],
      ]);
      expect(stepOf(eventOf(1.18, 60, engine))).toEqual(1);
    });

    it("nearer the preceding step, credits it to the step that requires it", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 62)]), 1.3],
      ]);
      expect(stepOf(eventOf(1.12, 62, engine))).toEqual(1);
    });

    it("twice in one window, counts the second strike as wrong", () => {
      const engine = strike([[1.0, 60]], startBoth(twoSteps));
      expect(eventOf(1.05, 60, engine)).toEqual({
        kind: "Wrong",
        step: 0,
        midi: 60,
      });
    });

    it("twice in one window, marks it wrong", () => {
      const engine = strike(
        [
          [1.0, 60],
          [1.05, 60],
        ],
        startBoth(twoSteps),
      );
      expect(Engine.marks(0, engine).wrong).toEqual([60]);
    });

    it("twice in one window, no longer marks it correct", () => {
      const engine = strike(
        [
          [1.0, 60],
          [1.05, 60],
        ],
        startBoth(twoSteps),
      );
      expect(Engine.marks(0, engine).correct).toEqual([]);
    });

    it("twice in one window, still counts the note as played", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.05, 60],
          ],
          twoSteps,
        ).perNote[0]?.correct,
      ).toEqual(true);
    });

    it("again at a step where its note has a tremolo, ignores the strike", () => {
      const engine = strike(
        [[1.0, 60]],
        startBoth([
          [
            step(0, 0, [{ ...note("RightHand", 60), tremolo: "Repeated" }]),
            1.0,
          ],
        ]),
      );
      expect(eventOf(1.05, 60, engine)).toEqual({ kind: "Ignored" });
    });
  });

  describe("when a key no nearby step requires is struck", () => {
    it("marks it wrong at the step", () => {
      expect(eventOf(1.0, 61, startBoth(twoSteps))).toEqual({
        kind: "Wrong",
        step: 0,
        midi: 61,
      });
    });

    it("counts it once", () => {
      expect(summaryAfter([[1.0, 61]], twoSteps).wrongCount).toEqual(1);
    });

    it("twice in one window, counts it twice", () => {
      expect(
        summaryAfter(
          [
            [1.0, 61],
            [1.1, 61],
          ],
          twoSteps,
        ).wrongCount,
      ).toEqual(2);
    });

    it("between the steps' windows, marks it wrong at no step", () => {
      expect(eventOf(1.25, 61, startBoth(twoSteps))).toEqual({
        kind: "Wrong",
        step: undefined,
        midi: 61,
      });
    });

    it("keeps the step's marks of the wrong key", () => {
      const engine = strike([[1.0, 61]], startBoth(twoSteps));
      expect(Engine.marks(0, engine).wrong).toEqual([61]);
    });
  });

  describe("when a key is struck during the count-in", () => {
    it("ignores it", () => {
      expect(eventOf(0.5, 61, startBoth(twoSteps))).toEqual({
        kind: "Ignored",
      });
    });

    it("does not count it as wrong", () => {
      expect(summaryAfter([[0.5, 61]], twoSteps).wrongCount).toEqual(0);
    });
  });

  describe("when a note is still sounding from an earlier step", () => {
    it("ignores a held note struck again", () => {
      const engine = startBoth([
        [
          step(0, 0, [lasting(0.5, "RightHand", 60), note("LeftHand", 48)]),
          1.0,
        ],
        [step(1, 0.25, [note("LeftHand", 50)]), 1.5],
      ]);
      expect(eventOf(1.5, 60, engine)).toEqual({ kind: "Ignored" });
    });

    it("ignores a tied note struck again", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [tied("RightHand", 60), note("LeftHand", 50)]), 1.5],
      ]);
      expect(eventOf(1.5, 60, engine)).toEqual({ kind: "Ignored" });
    });

    it("does not require a tied note again", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.5, 50],
          ],
          [
            [step(0, 0, [note("RightHand", 60)]), 1.0],
            [step(1, 0.25, [tied("RightHand", 60), note("LeftHand", 50)]), 1.5],
          ],
        ).notes,
      ).toEqual(1);
    });
  });

  describe("when a note is marked with an ornament", () => {
    it("counts its main note as correct", () => {
      expect(eventOf(1.0, 60, startBoth(trilledHalfNote))).toEqual({
        kind: "Correct",
        step: 0,
        midi: 60,
        inTime: true,
      });
    });

    it("counts the ornament's first key, struck in time, as the main note in time", () => {
      expect(eventOf(1.0, 62, startBoth(trilledHalfNote))).toEqual({
        kind: "Correct",
        step: 0,
        midi: 60,
        inTime: true,
      });
    });

    it("ignores the ornament's keys once the main note is struck", () => {
      const engine = strike([[1.0, 60]], startBoth(trilledHalfNote));
      expect(eventOf(1.05, 61, engine)).toEqual({ kind: "Ignored" });
    });

    it("ignores the ornament's keys while the other hand moves on", () => {
      const engine = strike(
        [
          [1.0, 60],
          [1.5, 50],
        ],
        startBoth(trilledHalfNote),
      );
      expect(eventOf(1.55, 62, engine)).toEqual({ kind: "Ignored" });
    });

    it("ignores the ornament's keys at the step where the note ends", () => {
      const engine = strike(
        [
          [1.0, 60],
          [1.5, 50],
        ],
        startBoth(trilledHalfNote),
      );
      expect(eventOf(1.9, 60, engine)).toEqual({ kind: "Ignored" });
    });

    it("counts a key on the other side of the ornament as wrong", () => {
      const engine = strike([[1.0, 60]], startBoth(trilledHalfNote));
      expect(stepOf(eventOf(1.05, 59, engine))).toEqual(0);
    });

    it("scores a whole trill begun on the note above as played without a wrong note", () => {
      const summary = summaryAfter(
        [
          [1.0, 48],
          [1.0, 62],
          [1.06, 60],
          [1.12, 62],
          [1.5, 50],
          [1.56, 60],
          [1.62, 62],
          [1.9, 60],
          [2.0, 64],
          [2.0, 52],
        ],
        trilledHalfNote,
      );
      expect([summary.notes, summary.timing, summary.wrongCount]).toEqual([
        1, 1, 0,
      ]);
    });

    describe("next to notes whose keys the ornament shares", () => {
      /** A right-hand D due at 0.5 seconds, a C trilled for a half note due at 1, and the given note due at 2. */
      function trillBetween(next: number) {
        return [
          [step(0, 0, [note("RightHand", 62)]), 0.5],
          [
            step(1, 0.25, [ornamented("Trill", lasting(0.5, "RightHand", 60))]),
            1.0,
          ],
          [step(2, 0.75, [note("RightHand", next)]), 2.0],
        ] as const satisfies readonly (readonly [Step, number])[];
      }

      it("scores the note before the trill, sharing its first key, and the trill as in time", () => {
        const summary = summaryAfter(
          [
            [0.5, 62],
            [1.0, 62],
            [1.06, 60],
          ],
          trillBetween(64),
        );
        expect([
          summary.perNote[0]?.inTime,
          summary.perNote[1]?.inTime,
        ]).toEqual([true, true]);
      });

      it("times the next note by its own strike, not by the trill's last strike of its key", () => {
        const summary = summaryAfter(
          [
            [1.0, 60],
            [1.82, 62],
            [1.88, 60],
            [2.0, 62],
          ],
          trillBetween(62),
        );
        expect(summary.perNote[2]?.inTime).toEqual(true);
      });

      it("times the next note by its own strike when it repeats the trilled note", () => {
        const summary = summaryAfter(
          [
            [1.0, 60],
            [1.82, 62],
            [1.88, 60],
            [2.0, 60],
          ],
          trillBetween(60),
        );
        expect(summary.perNote[2]?.inTime).toEqual(true);
      });

      it("counts the next note as played early when the trill's last strike of its key is all there is", () => {
        const summary = summaryAfter(
          [
            [1.0, 60],
            [1.82, 62],
          ],
          trillBetween(62),
        );
        expect([
          summary.perNote[2]?.correct,
          summary.perNote[2]?.inTime,
        ]).toEqual([true, false]);
      });

      it("times the note after a lower mordent by its own strike, when the mordent shares its key", () => {
        const summary = summaryAfter(
          [
            [1.0, 60],
            [1.06, 59],
            [1.12, 60],
            [1.85, 59],
            [2.0, 59],
          ],
          [
            [
              step(0, 0, [
                ornamented("LowerMordent", lasting(0.5, "RightHand", 60)),
              ]),
              1.0,
            ],
            [step(1, 0.5, [note("RightHand", 59)]), 2.0],
          ],
        );
        expect([summary.perNote[1]?.inTime, summary.wrongCount]).toEqual([
          true,
          0,
        ]);
      });

      it("keeps the next note's strike in time when a trill key follows it", () => {
        const summary = summaryAfter(
          [
            [1.0, 60],
            [2.0, 62],
            [2.08, 60],
          ],
          trillBetween(62),
        );
        expect([summary.perNote[2]?.inTime, summary.wrongCount]).toEqual([
          true,
          0,
        ]);
      });
    });

    it("still counts a plain note struck again at the step where it ends as wrong", () => {
      const engine = startBoth([
        [step(0, 0, [lasting(0.25, "RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 64)]), 1.5],
      ]);
      expect(eventOf(1.5, 60, engine).kind).toEqual("Wrong");
    });
  });

  describe("when grace notes lead into a note", () => {
    /**
     * A right-hand G due at 1 second, then an eighth A led into by a grace B over a left-hand chord of F♯ and C
     * led into by a grace E, due at 1.25 seconds, then a G due at 1.5 seconds.
     */
    const gracedSteps = [
      [step(0, 0, [note("RightHand", 67)]), 1.0],
      [
        step(1, 0.25, [
          graced([71], lasting(0.125, "RightHand", 69)),
          ...chord("LeftHand", [54, 60]).map((each) => graced([52], each)),
        ]),
        1.25,
      ],
      [step(2, 0.375, [note("RightHand", 67)]), 1.5],
    ] as const satisfies readonly (readonly [Step, number])[];

    it("ignores the grace key struck just before the note, nearer the step before", () => {
      const engine = strike([[1.0, 67]], startBoth(gracedSteps));
      expect(eventOf(1.1, 71, engine)).toEqual({ kind: "Ignored" });
    });

    it("ignores the grace key struck together with the note", () => {
      const engine = strike(
        [
          [1.0, 67],
          [1.25, 69],
        ],
        startBoth(gracedSteps),
      );
      expect(eventOf(1.26, 71, engine)).toEqual({ kind: "Ignored" });
    });

    it("ignores a left-hand grace key", () => {
      const engine = strike([[1.0, 67]], startBoth(gracedSteps));
      expect(eventOf(1.2, 52, engine)).toEqual({ kind: "Ignored" });
    });

    it("times the note by its own strike, not by the grace note's", () => {
      const engine = strike(
        [
          [1.0, 67],
          [1.2, 71],
        ],
        startBoth(gracedSteps),
      );
      expect(eventOf(1.4, 69, engine)).toEqual({
        kind: "Correct",
        step: 1,
        midi: 69,
        inTime: false,
      });
    });

    it("scores the passage played with its grace notes as played without a wrong note", () => {
      const summary = summaryAfter(
        [
          [1.0, 67],
          [1.2, 52],
          [1.22, 71],
          [1.25, 69],
          [1.25, 54],
          [1.25, 60],
          [1.5, 67],
        ],
        gracedSteps,
      );
      expect([summary.notes, summary.timing, summary.wrongCount]).toEqual([
        1, 1, 0,
      ]);
    });

    it("ignores a grace key written at the end of a measure, struck before the next note", () => {
      const endOfMeasure = [
        [step(0, 0, [graced([74], note("RightHand", 67))]), 1.0],
        [step(1, 0.25, [note("RightHand", 72)]), 1.5],
      ] as const satisfies readonly (readonly [Step, number])[];
      const engine = strike([[1.0, 67]], startBoth(endOfMeasure));
      expect(eventOf(1.45, 74, engine)).toEqual({ kind: "Ignored" });
      });
    });

  describe("when one hand is scored alone", () => {
    /** A right-hand note, a left-hand note alone, and a right-hand note, due at 1, 1.5, and 2 seconds, over a left-hand half note. */
    const handsInTurn = [
      [step(0, 0, [note("RightHand", 60), lasting(0.5, "LeftHand", 48)]), 1.0],
      [step(1, 0.25, [note("LeftHand", 50)]), 1.5],
      [step(2, 0.5, [note("RightHand", 64), note("LeftHand", 52)]), 2.0],
    ] as const satisfies readonly (readonly [Step, number])[];

    function startRight() {
      return Engine.start(config("RightOnly"), handsInTurn);
    }

    it("ignores a key the other hand plays at the matched step", () => {
      expect(eventOf(2.0, 52, startRight())).toEqual({ kind: "Ignored" });
    });

    it("ignores a key the other hand plays at a step of its own", () => {
      expect(eventOf(1.5, 50, startRight())).toEqual({ kind: "Ignored" });
    });

    it("ignores a key of a note the other hand still holds", () => {
      expect(eventOf(1.5, 48, startRight())).toEqual({ kind: "Ignored" });
    });

    it("ignores a key the other hand plays at the step where the scored hand already played it", () => {
      const engine = strike(
        [[1.0, 60]],
        Engine.start(config("RightOnly"), [
          [step(0, 0, [note("RightHand", 60), note("LeftHand", 60)]), 1.0],
        ]),
      );
      expect(eventOf(1.05, 60, engine)).toEqual({ kind: "Ignored" });
    });

    it("does not count the other hand's keys against the notes score", () => {
      expect(
        Engine.finish(
          strike(
            [
              [1.0, 60],
              [1.0, 48],
              [1.5, 50],
              [2.0, 64],
              [2.0, 52],
            ],
            startRight(),
          ),
        ).notes,
      ).toEqual(1);
    });

    it("counts a key of the other hand's note that has ended as wrong", () => {
      expect(eventOf(2.0, 50, startRight()).kind).toEqual("Wrong");
    });

    it("counts a key neither hand plays as wrong", () => {
      expect(eventOf(1.0, 49, startRight()).kind).toEqual("Wrong");
    });
  });

  describe("when the cursor passes a step", () => {
    it("reports the required keys that were not struck as missed", () => {
      expect(Engine.passed(1, startBoth(twoSteps))[1]).toEqual([
        { step: 0, midis: [60] },
      ]);
    });

    it("marks the missed notes on the step", () => {
      const passed = Engine.passed(1, startBoth(twoSteps))[0];
      expect(Engine.marks(0, passed).missed).toEqual([60]);
    });

    it("leaves open the window of an earlier step that has not yet closed", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 62)]), 1.1],
      ]);
      expect(Engine.passed(1, engine)[1]).toEqual([]);
    });

    it("moves the current step", () => {
      const passed = Engine.passed(1, startBoth(twoSteps))[0];
      expect(Engine.currentStep(passed)?.index).toEqual(1);
    });

    it("past the last step, finishes", () => {
      const passed = Engine.passed(2, startBoth(twoSteps))[0];
      expect(Engine.isFinished(passed)).toEqual(true);
    });
  });

  describe("when finished", () => {
    it("counts the share of required notes played with the right pitch", () => {
      expect(summaryAfter([[1.0, 60]], twoSteps).notes).toBeCloseTo(0.5, 9);
    });

    it("counts the correct notes against the required notes plus the wrong strikes", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.5, 61],
          ],
          twoSteps,
        ).notes,
      ).toBeCloseTo(1 / 3, 9);
    });

    it("counts extra strikes of the right keys against the notes score", () => {
      const threeGs = [0, 1, 2].map(
        (index) =>
          [
            step(index, index * 0.25, [note("RightHand", 67)]),
            1 + index,
          ] as const,
      );
      expect(
        summaryAfter(
          [
            [1.0, 67],
            [1.1, 67],
            [2.0, 67],
            [2.1, 67],
            [3.0, 67],
          ],
          threeGs,
        ).notes,
      ).toBeCloseTo(3 / 5, 9);
    });

    it("counts the share of correct notes played in time", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.65, 62],
          ],
          twoSteps,
        ).timing,
      ).toEqual(0.5);
    });

    it("has no timing score when no note was correct", () => {
      expect(summaryAfter([[1.0, 61]], twoSteps).timing).toEqual(undefined);
    });

    it("counts a step at which a wrong key was struck as kept in flow", () => {
      expect(
        summaryAfter(
          [
            [1.0, 61],
            [1.5, 62],
          ],
          twoSteps,
        ).flow,
      ).toBeCloseTo(1, 9);
    });

    it("counts a step at which nothing was struck as lost from flow", () => {
      expect(summaryAfter([[1.0, 60]], twoSteps).flow).toBeCloseTo(0.5, 9);
    });

    it("counts the steps at which any key was struck", () => {
      expect(summaryAfter([[1.0, 61]], twoSteps).stepsPlayed).toEqual(1);
    });

    it("leaves rests out of every score", () => {
      const summary = summaryAfter(
        [[1.0, 60]],
        [
          [step(0, 0, [note("RightHand", 60)]), 1.0],
          [rest(1, 0.25), 1.5],
        ],
      );
      expect([summary.notes, summary.timing, summary.flow]).toEqual([1, 1, 1]);
    });

    it("scores 1 on the notes and flow shares when there is nothing to count", () => {
      const summary = summaryAfter([], [[rest(0, 0), 1.0]]);
      expect([summary.notes, summary.flow]).toEqual([1, 1]);
    });

    it("lists every required note in step order with its outcome", () => {
      expect(
        summaryAfter(
          [
            [1.0, 64],
            [1.65, 62],
          ],
          [
            [step(0, 0, chord("RightHand", [60, 64])), 1.0],
            [step(1, 0.25, [note("RightHand", 62)]), 1.5],
          ],
        ).perNote,
      ).toEqual([
        {
          stepIndex: 0,
          midi: 60,
          hand: "RightHand",
          correct: false,
          inTime: false,
        },
        {
          stepIndex: 0,
          midi: 64,
          hand: "RightHand",
          correct: true,
          inTime: true,
        },
        {
          stepIndex: 1,
          midi: 62,
          hand: "RightHand",
          correct: true,
          inTime: false,
        },
      ]);
    });

    it("scores only the chosen hands' notes", () => {
      const engine = strike(
        [[1.0, 48]],
        Engine.start(config("LeftOnly"), [
          [step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]), 1.0],
        ]),
      );
      expect(
        Engine.finish(engine).perNote.map((result) => result.midi),
      ).toEqual([48]);
    });
  });

  describe("when finished with mistakes", () => {
    it("reports the wrong keys struck at each step", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.5, 61],
            [1.5, 62],
          ],
          twoSteps,
        ).mistakes,
      ).toEqual([{ step: 1, wrong: [61], missed: [] }]);
    });

    it("reports the required notes not played", () => {
      expect(summaryAfter([[1.0, 60]], twoSteps).mistakes).toEqual([
        { step: 1, wrong: [], missed: [62] },
      ]);
    });

    it("reports a wrong key struck outside every window at the step due nearest", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.28, 65],
            [1.5, 62],
          ],
          twoSteps,
        ).mistakes,
      ).toEqual([{ step: 1, wrong: [65], missed: [] }]);
    });

    it("reports a note played a step late only as missed", () => {
      expect(
        summaryAfter(
          [
            [1.5, 60],
            [2.0, 62],
          ],
          [...twoSteps, [step(2, 0.5, [note("RightHand", 64)]), 2.0]],
        ).mistakes,
      ).toEqual([
        { step: 0, wrong: [], missed: [60] },
        { step: 1, wrong: [], missed: [62] },
        { step: 2, wrong: [], missed: [64] },
      ]);
    });

    it("identifies steps by their index", () => {
      const later = twoSteps.map(
        ([given, due]) => [{ ...given, index: given.index + 4 }, due] as const,
      );
      expect(summaryAfter([[1.0, 60]], later).mistakes).toEqual([
        { step: 5, wrong: [], missed: [62] },
      ]);
    });
  });
});
