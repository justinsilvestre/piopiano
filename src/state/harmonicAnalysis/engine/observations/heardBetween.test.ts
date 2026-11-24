import { describe, expect, it } from "vitest";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  firstEventFrom,
  notesStruckBetween,
} from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const passage = observe(
  stepsOf([
    {
      at: 0,
      notes: [
        { name: "E5", length: 0.25 },
        { name: "C4", length: 1, hand: "LeftHand" },
      ],
    },
    { at: 0.25, notes: [{ name: "D5", length: 0.25 }] },
    {
      at: 0.5,
      notes: [
        { name: "C5", length: 0.25 },
        { name: "G3", length: 0.5, hand: "LeftHand" },
      ],
    },
    { at: 0.75, notes: [{ name: "B4", length: 0.25 }] },
  ]),
);

const idsOf = (notes: readonly Readonly<{ id: number }>[]) =>
  notes.map((note) => note.id);

describe("notesStruckBetween", () => {
  it("gives the notes struck at the events in the range, in the order they begin", () => {
    const heard = heardUpTo(passage, 3);
    expect(idsOf(notesStruckBetween(heard, 1, 3))).toEqual(
      idsOf(
        heard.notes.filter(
          (note) => note.eventIndex >= 1 && note.eventIndex < 3,
        ),
      ),
    );
  });

  it("gives the notes up to the latest event heard when no end is given", () => {
    expect(idsOf(notesStruckBetween(heardUpTo(passage, 2), 1))).toEqual([
      2, 3, 4,
    ]);
  });

  it("gives nothing for a range before the first event", () => {
    expect(notesStruckBetween(heardUpTo(passage, 3), 0, 0)).toEqual([]);
  });
});

describe("firstEventFrom", () => {
  it("gives the event that begins at the time", () => {
    expect(firstEventFrom(heardUpTo(passage, 3), 0.5)).toBe(2);
  });

  it("gives the next event after a time between events", () => {
    expect(firstEventFrom(heardUpTo(passage, 3), 0.3)).toBe(2);
  });

  it("gives one past the latest event heard after it", () => {
    expect(firstEventFrom(heardUpTo(passage, 1), 0.6)).toBe(2);
  });
});

describe("heardUpTo", () => {
  it("keeps the notes struck up to the latest event", () => {
    expect(idsOf(heardUpTo(passage, 1).notes)).toEqual([0, 1, 2]);
  });
});
