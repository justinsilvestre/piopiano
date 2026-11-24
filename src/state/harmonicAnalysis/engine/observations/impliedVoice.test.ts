import { describe, expect, it } from "vitest";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  continuationInVoice,
  OPEN_REACH,
  type Reach,
} from "#state/harmonicAnalysis/engine/observations/impliedVoice.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** What the first note's voice did with it once the whole passage is heard: the note that continues it and the event that shows it, or where it lapsed. */
function continuationOfFirstIn(events: readonly TestEvent[], reach: Reach) {
  const passage = observe(stepsOf(events));
  const [first] = passage.notes;
  const found =
    first &&
    continuationInVoice(heardUpTo(passage, events.length - 1), first, reach);
  if (found === undefined) return undefined;
  return found.kind === "Lapse"
    ? { lapsedAt: found.at }
    : { id: found.note.id, at: found.at };
}

function continuationOfFirst(names: readonly string[], reach = OPEN_REACH) {
  return continuationOfFirstIn(melody(...names), reach);
}

/** The melody's first note, then a bass note at each event given as undefined, in the left hand, which is another voice. */
function withRests(...names: readonly (string | undefined)[]) {
  return names.map((name, index) => ({
    at: index / 4,
    notes: [
      name === undefined
        ? { name: "C3", length: 0.25, hand: "LeftHand" as const }
        : { name, length: 0.25 },
    ],
  }));
}

/** A reach whose end is the given event, the first past it. */
const reachTo = (end: number | undefined): Reach => ({ end });

describe("continuationInVoice", () => {
  it("is not known before the next note of the line is heard", () => {
    expect(continuationOfFirst(["F5"])).toBeUndefined();
  });

  it("is the next note of the line where that is a step away", () => {
    expect(continuationOfFirst(["F5", "E5", "G4"])).toEqual({ id: 1, at: 1 });
  });

  it("is the next note of the line where that repeats the note", () => {
    expect(continuationOfFirst(["F5", "F5"])).toEqual({ id: 1, at: 1 });
  });

  describe("when the line leaps away", () => {
    it("is not known while the line goes on leaping", () => {
      expect(continuationOfFirst(["F5", "G4", "D5"])).toBeUndefined();
    });

    it("is the first later note of the line a step from the note", () => {
      expect(continuationOfFirst(["F5", "G4", "D5", "G4", "E5"])).toEqual({
        id: 4,
        at: 4,
      });
    });

    it("is the note leapt to once the line moves on by step somewhere else", () => {
      expect(continuationOfFirst(["F5", "G4", "A4"])).toEqual({ id: 1, at: 2 });
    });

    it("is a note back in its register heard before the end of its reach", () => {
      expect(
        continuationOfFirst(["F5", "G4", "D5", "B4", "G4", "E5"], { end: 6 }),
      ).toEqual({ id: 5, at: 5 });
    });

    it("is the note leapt to once its reach is over with no note back in its register", () => {
      expect(
        continuationOfFirst(["F5", "G4", "D5", "B4", "G4", "D5"], { end: 5 }),
      ).toEqual({ id: 1, at: 5 });
    });

    it("is not known before its reach is over, while the line goes on leaping", () => {
      expect(
        continuationOfFirst(["F5", "G4", "D5", "B4", "G4", "D5"], {
          end: undefined,
        }),
      ).toBeUndefined();
    });

    it("leaves out a note back in its register after its reach is over", () => {
      expect(
        continuationOfFirst(["F5", "G4", "D5", "B4", "G4", "E5"], { end: 4 }),
      ).toEqual({ id: 1, at: 4 });
    });
  });

  describe("within its reach", () => {
    it("is the next note of the line struck at the last event before its reach ends", () => {
      expect(
        continuationOfFirstIn(withRests("F5", undefined, "E5"), reachTo(3)),
      ).toEqual({ id: 2, at: 2 });
    });

    it("is not known while its reach has not passed", () => {
      expect(
        continuationOfFirstIn(withRests("F5", undefined), reachTo(undefined)),
      ).toBeUndefined();
    });
  });

  describe("past its reach", () => {
    it("lapses at the end of its reach, when the next note of the line comes after", () => {
      expect(
        continuationOfFirstIn(
          withRests("F5", undefined, undefined, "E5"),
          reachTo(2),
        ),
      ).toEqual({ lapsedAt: 2 });
    });

    it("lapses at the end of its reach, while its line is silent", () => {
      expect(
        continuationOfFirstIn(
          withRests("F5", undefined, undefined),
          reachTo(2),
        ),
      ).toEqual({ lapsedAt: 2 });
    });
  });
});
