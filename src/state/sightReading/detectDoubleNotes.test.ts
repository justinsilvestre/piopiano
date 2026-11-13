import { lasting, step } from "#state/fixtures.ts";
import type { Note, Step } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("double-notes and two-note-chords, through Pattern.covers", () => {
  describe("a run of three eighth-note thirds in one hand", () => {
    it("is covered by double-notes", () => {
      expect(
        Pattern.covers(
          "double-notes",
          run(0.125, [
            [60, 64],
            [62, 65],
            [64, 67],
          ]),
        ),
      ).toEqual([
        ...pairRefs(0, [60, 64]),
        ...pairRefs(1, [62, 65]),
        ...pairRefs(2, [64, 67]),
      ]);
    });

    it("is not covered by two-note-chords", () => {
      expect(
        Pattern.covers(
          "two-note-chords",
          run(0.125, [
            [60, 64],
            [62, 65],
            [64, 67],
          ]),
        ),
      ).toEqual([]);
    });
  });

  describe("a run of three eighth-note sixths", () => {
    it("is covered by double-notes", () => {
      expect(
        Pattern.covers(
          "double-notes",
          run(0.125, [
            [60, 69],
            [62, 70],
            [64, 72],
          ]),
        ),
      ).toHaveLength(6);
    });
  });

  describe("a run of only two thirds", () => {
    it("is left to two-note-chords", () => {
      expect(
        Pattern.covers(
          "double-notes",
          run(0.125, [
            [60, 64],
            [62, 65],
          ]),
        ),
      ).toEqual([]);
    });
  });

  describe("a run of quarter-note thirds", () => {
    it("is left to two-note-chords", () => {
      expect(
        Pattern.covers(
          "double-notes",
          run(0.25, [
            [60, 64],
            [62, 65],
            [64, 67],
          ]),
        ),
      ).toEqual([]);
    });

    it("stays covered by two-note-chords", () => {
      expect(
        Pattern.covers(
          "two-note-chords",
          run(0.25, [
            [60, 64],
            [62, 65],
            [64, 67],
          ]),
        ),
      ).toHaveLength(6);
    });
  });

  describe("a run of eighth-note fifths", () => {
    it("is not covered by double-notes", () => {
      expect(
        Pattern.covers(
          "double-notes",
          run(0.125, [
            [60, 67],
            [62, 69],
            [64, 71],
          ]),
        ),
      ).toEqual([]);
    });
  });

  describe("thirds broken by a gap", () => {
    it("are not covered by double-notes", () => {
      expect(
        Pattern.covers(
          "double-notes",
          withGap(
            run(0.125, [
              [60, 64],
              [62, 65],
              [64, 67],
            ]),
          ),
        ),
      ).toEqual([]);
    });
  });

  describe("a run followed by a held third", () => {
    it("leaves the held third to two-note-chords", () => {
      expect(
        Pattern.covers("two-note-chords", [
          ...run(0.125, [
            [60, 64],
            [62, 65],
            [64, 67],
          ]),
          held(3, 0.375),
        ]),
      ).toEqual([ref(3, 72), ref(3, 76)]);
    });
  });
});

function run(
  length: number,
  intervals: readonly (readonly [number, number])[],
): Step[] {
  return intervals.map((pair, index) =>
    step(index, index * length, pairNotes(length, pair)),
  );
}

function withGap(steps: readonly Step[]): Step[] {
  return steps.map((each, index) =>
    index === 2 ? { ...each, timestamp: each.timestamp + 0.5 } : each,
  );
}

function held(index: number, timestamp: number): Step {
  return step(index, timestamp, pairNotes(0.5, [72, 76]));
}

function pairNotes(
  length: number,
  [low, high]: readonly [number, number],
): Note[] {
  return [
    lasting(length, "RightHand", low),
    lasting(length, "RightHand", high),
  ];
}

function pairRefs(
  index: number,
  [low, high]: readonly [number, number],
): NoteRef[] {
  return [ref(index, low), ref(index, high)];
}

function ref(stepIndex: number, midi: number): NoteRef {
  return { stepIndex, midi };
}
