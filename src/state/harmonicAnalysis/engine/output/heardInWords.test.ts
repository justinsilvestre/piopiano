import { describe, expect, it } from "vitest";
import { steps as clementiSteps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import {
  type Observations,
  observe,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
  type TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { heardInWords } from "#state/harmonicAnalysis/engine/output/heardInWords.ts";

const left = (name: string, length = 0.25): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});
const right = (name: string, length = 0.25): TestNote => ({ name, length });

function observed(...events: readonly (readonly TestNote[])[]): Observations {
  const timed = events.map(
    (notes, index) => ({ at: index / 4, notes }) satisfies TestEvent,
  );
  return observe(stepsOf(timed));
}

const lastSentence = (...events: readonly (readonly TestNote[])[]) =>
  heardInWords(observed(...events), events.length - 1);

describe("heardInWords", () => {
  describe("once the music has stopped", () => {
    it("says the last notes stop", () => {
      expect(heardInWords(observed([right("C5")]), 1)).toBe(
        "The last notes stop.",
      );
    });
  });

  describe("for a first note in one hand", () => {
    it("names the note and the hand", () => {
      expect(lastSentence([right("C5")])).toBe("C in the right hand.");
    });
  });

  describe("for a note in the left hand", () => {
    it("names the left hand", () => {
      expect(lastSentence([left("C3")])).toBe("C in the left hand.");
    });
  });

  describe("for a repeated note", () => {
    it("says again", () => {
      expect(lastSentence([right("G4")], [right("G4")])).toBe(
        "G again in the right hand.",
      );
    });
  });

  describe("for a note a half step from the one before", () => {
    it("says half step above", () => {
      expect(lastSentence([right("F4")], [right("F#4")])).toBe(
        "F♯ in the right hand, a half step above the F.",
      );
    });

    it("says half step below", () => {
      expect(lastSentence([right("F#4")], [right("F4")])).toBe(
        "F in the right hand, a half step below the F♯.",
      );
    });
  });

  describe("for a note a number of letters from the one before", () => {
    it("says a step above", () => {
      expect(lastSentence([right("C5")], [right("D5")])).toBe(
        "D in the right hand, a step above the C.",
      );
    });

    it("says a third above", () => {
      expect(lastSentence([right("C5")], [right("E5")])).toBe(
        "E in the right hand, a third above the C.",
      );
    });

    it("says a fourth below", () => {
      expect(lastSentence([right("C5")], [right("G4")])).toBe(
        "G in the right hand, a fourth below the C.",
      );
    });

    it("says a seventh above", () => {
      expect(lastSentence([right("C5")], [right("B5")])).toBe(
        "B in the right hand, a seventh above the C.",
      );
    });

    it("says an octave above", () => {
      expect(lastSentence([right("G4")], [right("G5")])).toBe(
        "G in the right hand, an octave above the G.",
      );
    });

    it("says more than an octave below", () => {
      expect(lastSentence([right("E5")], [right("C4")])).toBe(
        "C in the right hand, more than an octave below the E.",
      );
    });

    it("counts letters across a flat or sharp", () => {
      expect(lastSentence([right("Gb4")], [right("F4")])).toBe(
        "F in the right hand, a step below the G♭.",
      );
    });
  });

  describe("for several notes struck by one hand", () => {
    it("names two from the lowest up", () => {
      expect(lastSentence([left("E3"), left("C3")])).toBe(
        "C and E in the left hand.",
      );
    });

    it("names three from the lowest up", () => {
      expect(lastSentence([left("G3"), left("E3"), left("C3")])).toBe(
        "C, E and G in the left hand.",
      );
    });
  });

  describe("when both hands strike", () => {
    it("gives the right hand's phrase, then the left's", () => {
      expect(
        lastSentence([right("G4"), left("C3")], [right("F4"), left("C3")]),
      ).toBe(
        "F in the right hand, a step below the G, and C again in the left hand.",
      );
    });
  });

  describe("when each hand strikes the same spelling", () => {
    it("gives the octave distance", () => {
      expect(lastSentence([right("C5"), left("C3")])).toBe(
        "C in both hands, two octaves apart.",
      );
    });

    it("says an octave apart", () => {
      expect(lastSentence([right("C4"), left("C3")])).toBe(
        "C in both hands, an octave apart.",
      );
    });

    it("says three octaves apart", () => {
      expect(lastSentence([right("C6"), left("C3")])).toBe(
        "C in both hands, three octaves apart.",
      );
    });

    it("names no distance for the same pitch", () => {
      expect(lastSentence([right("C4"), left("C4")])).toBe("C in both hands.");
    });

    it("adds each hand's motion after a colon", () => {
      expect(
        lastSentence([right("F#4"), left("D2")], [right("G4"), left("G2")]),
      ).toBe(
        "G in both hands, two octaves apart: the right hand a step above the F♯, the left hand a fourth above the D.",
      );
    });

    it("adds only the hand that moved", () => {
      expect(
        lastSentence([right("F#4"), left("G2")], [right("G4"), left("G2")]),
      ).toBe(
        "G in both hands, two octaves apart: the right hand a step above the F♯.",
      );
    });

    it("adds nothing when both hands repeat", () => {
      expect(
        lastSentence([right("G4"), left("G2")], [right("G4"), left("G2")]),
      ).toBe("G in both hands, two octaves apart.");
    });
  });

  describe("when an earlier note is still sounding", () => {
    it("names one held note", () => {
      expect(lastSentence([left("C3", 1)], [right("E5")])).toBe(
        "E in the right hand, while C is still held.",
      );
    });

    it("names held notes from the lowest up", () => {
      expect(lastSentence([right("G4", 1), left("C3", 1)], [right("E5")])).toBe(
        "E in the right hand, a sixth above the G, while C and G are still held.",
      );
    });

    it("names a doubled held note once", () => {
      expect(lastSentence([right("C5", 1), left("C3", 1)], [right("E5")])).toBe(
        "E in the right hand, a third above the C, while C is still held.",
      );
    });
  });

  describe("in the Clementi passage", () => {
    const clementi = observe(clementiSteps);
    const heardAt = (index: number) => heardInWords(clementi, index);

    it("opens with both hands on C", () => {
      expect(heardAt(0)).toBe("C in both hands, two octaves apart.");
    });

    it("climbs a third in the right hand", () => {
      expect(heardAt(1)).toBe("E in the right hand, a third above the C.");
    });

    it("drops a fourth in the right hand", () => {
      expect(heardAt(3)).toBe("G in the right hand, a fourth below the C.");
    });

    it("repeats a note", () => {
      expect(heardAt(4)).toBe("G again in the right hand.");
    });

    it("moves both hands apart", () => {
      expect(heardAt(10)).toBe(
        "F in the right hand, a step below the G, and C again in the left hand.",
      );
    });

    it("meets in G with a leading tone behind it", () => {
      expect(heardAt(45)).toBe(
        "G in both hands, two octaves apart: the right hand a step above the F♯, the left hand a fourth above the D.",
      );
    });
  });
});
