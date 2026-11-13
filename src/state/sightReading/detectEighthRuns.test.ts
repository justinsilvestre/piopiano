import { step, valued } from "#state/fixtures.ts";
import * as PartFixtures from "#state/partFixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("eighth-notes and eighth-note-runs, through Pattern.covers", () => {
  describe("four eighth notes in a row in one hand", () => {
    it("are covered by eighth-note-runs", () => {
      expect(
        Pattern.covers("eighth-note-runs", eighths([60, 62, 64, 65])),
      ).toEqual([ref(0, 60), ref(1, 62), ref(2, 64), ref(3, 65)]);
    });

    it("are not covered by eighth-notes", () => {
      expect(Pattern.covers("eighth-notes", eighths([60, 62, 64, 65]))).toEqual(
        [],
      );
    });
  });

  describe("three eighth notes in a row", () => {
    it("are not covered by eighth-note-runs", () => {
      expect(Pattern.covers("eighth-note-runs", eighths([60, 62, 64]))).toEqual(
        [],
      );
    });

    it("are covered by eighth-notes", () => {
      expect(
        Pattern.covers("eighth-notes", eighths([60, 62, 64])),
      ).toHaveLength(3);
    });
  });

  describe("eighth notes with a chord among them", () => {
    it("count the chord as one note of the run", () => {
      expect(
        Pattern.covers(
          "eighth-note-runs",
          eighthsAt([
            [0, [60]],
            [0.125, [64, 67]],
            [0.25, [62]],
            [0.375, [60]],
          ]),
        ),
      ).toHaveLength(5);
    });
  });

  describe("two pairs of eighth notes with a gap between them", () => {
    it("are not covered by eighth-note-runs", () => {
      expect(
        Pattern.covers(
          "eighth-note-runs",
          eighthsAt([
            [0, [60]],
            [0.125, [62]],
            [0.5, [64]],
            [0.625, [65]],
          ]),
        ),
      ).toEqual([]);
    });
  });

  describe("eighth notes broken by a quarter note", () => {
    it("are not covered by eighth-note-runs", () => {
      expect(
        Pattern.covers(
          "eighth-note-runs",
          brokenBy(valued("Quarter", 0, "RightHand", 67)),
        ),
      ).toEqual([]);
    });
  });

  describe("eighth notes broken by a tie", () => {
    it("are not covered by eighth-note-runs", () => {
      expect(
        Pattern.covers(
          "eighth-note-runs",
          brokenBy(tiedOn(valued("Eighth", 0, "RightHand", 67))),
        ),
      ).toEqual([]);
    });
  });

  describe("eighth notes in the two hands taking turns", () => {
    it("are not covered by eighth-note-runs", () => {
      expect(
        Pattern.covers("eighth-note-runs", [
          step(0, 0, [eighth("RightHand", 60)]),
          step(1, 0.125, [eighth("LeftHand", 48)]),
          step(2, 0.25, [eighth("RightHand", 62)]),
          step(3, 0.375, [eighth("LeftHand", 50)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("runs that cross barlines", () => {
    it("are covered by eighth-note-runs", () => {
      expect(
        Pattern.covers("eighth-note-runs", PartFixtures.eighthRuns),
      ).toHaveLength(16);
    });
  });

  describe("a tied eighth note before a run", () => {
    it("is covered by eighth-notes", () => {
      expect(
        Pattern.covers("eighth-notes", [
          step(0, 0, [tiedOn(valued("Eighth", 0, "RightHand", 59))]),
          ...eighths([60, 62, 64, 65]).map((each) => ({
            ...each,
            index: each.index + 1,
            timestamp: each.timestamp + 0.25,
          })),
        ]),
      ).toEqual([ref(0, 59)]);
    });
  });
});

function eighth(hand: Hand, midi: number): Note {
  return valued("Eighth", 0, hand, midi);
}

/** An eighth note whose sound carries on through a tie into the next eighth. */
function tiedOn(note: Note): Note {
  return { ...note, durationWholeNotes: 0.25 };
}

function eighths(midis: readonly number[]): Step[] {
  return eighthsAt(midis.map((midi, position) => [position * 0.125, [midi]]));
}

function eighthsAt(
  strikes: readonly (readonly [number, readonly number[]])[],
): Step[] {
  return strikes.map(([time, midis], index) =>
    step(
      index,
      time,
      midis.map((midi) => eighth("RightHand", midi)),
    ),
  );
}

/** Two eighth notes, the given note, and two more eighth notes, each starting where the one before ends. */
function brokenBy(note: Note): Step[] {
  return [
    step(0, 0, [eighth("RightHand", 60)]),
    step(1, 0.125, [eighth("RightHand", 62)]),
    step(2, 0.25, [note]),
    step(3, 0.25 + note.durationWholeNotes, [eighth("RightHand", 64)]),
    step(4, 0.375 + note.durationWholeNotes, [eighth("RightHand", 65)]),
  ];
}

function ref(stepIndex: number, midi: number): NoteRef {
  return { stepIndex, midi };
}
