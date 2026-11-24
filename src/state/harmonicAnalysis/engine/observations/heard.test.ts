import { describe, expect, it } from "vitest";
import {
  hasEnded,
  hasStopped,
  heardUpTo,
  isFollowedBySilence,
  nextInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const passage = observe(
  stepsOf([
    { at: 0, notes: [{ name: "C5", length: 0.25 }] },
    { at: 0.25, notes: [{ name: "D5", length: 0.25 }] },
    { at: 1, notes: [{ name: "E5", length: 0.25 }] },
  ]),
);
const [first, second] = passage.notes;

describe("heard", () => {
  describe("nextInLine", () => {
    it("knows nothing of a note not yet heard", () => {
      const heard = heardUpTo(passage, 0);
      expect(first && nextInLine(heard, first)).toBeUndefined();
    });

    it("finds the next note once it is heard", () => {
      const heard = heardUpTo(passage, 1);
      expect(first && nextInLine(heard, first)?.id).toBe(1);
    });
  });

  it("lists only the notes heard so far", () => {
    expect(heardUpTo(passage, 1).notes).toHaveLength(2);
  });

  describe("when a note is still sounding", () => {
    it("has not ended", () => {
      const heard = heardUpTo(passage, 1);
      expect(second && hasEnded(heard, second)).toBe(false);
    });
  });

  describe("when a note ended before the next one in its line began", () => {
    it("is followed by silence", () => {
      const heard = heardUpTo(passage, 2);
      expect(second && isFollowedBySilence(heard, second)).toBe(true);
    });
  });

  describe("when the next note in the line follows straight on", () => {
    it("is not followed by silence", () => {
      const heard = heardUpTo(passage, 2);
      expect(first && isFollowedBySilence(heard, first)).toBe(false);
    });
  });

  describe("once the music has stopped", () => {
    const end = heardUpTo(passage, passage.events.length);

    it("has stopped", () => {
      expect(hasStopped(end)).toBe(true);
    });

    it("hears up to where the last note stops", () => {
      expect(end.time).toBe(1.25);
    });
  });

  it("has not stopped at the last event", () => {
    expect(hasStopped(heardUpTo(passage, passage.events.length - 1))).toBe(
      false,
    );
  });
});
