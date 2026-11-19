import { describe, expect, it } from "vitest";
import {
  bassesUnder,
  bassNoteOf,
  inversionStretchesOf,
  memberInBassAt,
  openingBassUnder,
} from "#state/harmonicAnalysis/engine/bassUnder.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestNote,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** C4 and E4 over C3, then over G2, then over F2: notes 0–2, then 3 and 4. */
const heard = heardUpTo(
  observe(
    stepsOf([
      { at: 0, notes: [right("C4", 1), right("E4", 1), left("C3", 0.25)] },
      { at: 0.25, notes: [left("G2", 0.25)] },
      { at: 0.5, notes: [left("F2", 0.25)] },
    ]),
  ),
  2,
);

const C3 = 2;
const G2 = 3;
const F2 = 4;

describe("openingBassUnder", () => {
  const notes = heard.notes;
  it("hears the chord over the first of the bass notes given that is its member", () => {
    expect(
      openingBassUnder(heard, chord("C"), 2, [notes[F2], notes[G2]])[0]?.noteId,
    ).toBe(G2);
  });

  it("names it over no bass where none of them is its member", () => {
    expect(
      openingBassUnder(heard, chord("C"), 2, [notes[F2]])[0]?.noteId,
    ).toBeUndefined();
  });
});

describe("bassesUnder", () => {
  it("gives each bass the member it is of the chord", () => {
    expect(
      bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 1, noteId: G2 },
      ]).map((each) => each.member),
    ).toEqual([0, 2]);
  });

  it("leaves the member before standing under a bass outside the chord", () => {
    expect(
      bassesUnder(heard, chord("C"), [
        { from: 0, noteId: G2 },
        { from: 2, noteId: F2 },
      ]).at(-1)?.member,
    ).toBe(2);
  });

  it("leaves the member before standing under a member struck between beats", () => {
    const offBeat = heardUpTo(
      observe(
        stepsOf([
          { at: 0, notes: [right("E4", 1), left("C3", 0.125)] },
          { at: 0.125, notes: [left("G2", 0.125)] },
        ]),
      ),
      1,
    );
    expect(
      bassesUnder(offBeat, chord("C"), [
        { from: 0, noteId: 1 },
        { from: 1, noteId: 2 },
      ]).at(-1)?.member,
    ).toBe(0);
  });

  it("gives the root under a bass outside the chord where it begins", () => {
    expect(
      bassesUnder(heard, chord("C"), [{ from: 0, noteId: F2 }])[0]?.member,
    ).toBe(0);
  });
});

describe("inversionStretchesOf", () => {
  it("gives a stretch for each member in the bass", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 1, noteId: G2 },
      ]),
    };
    expect(inversionStretchesOf(tonic)).toEqual([
      { from: 0, to: 1, member: 0 },
      { from: 1, to: 3, member: 2 },
    ]);
  });

  it("begins the first stretch where the chord begins", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [{ from: 1, noteId: G2 }]),
    };
    expect(inversionStretchesOf(tonic)[0]?.from).toBe(0);
  });

  it("keeps one stretch where a bass outside the chord comes between", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 2, noteId: F2 },
      ]),
    };
    expect(inversionStretchesOf(tonic)).toHaveLength(1);
  });
});

describe("memberInBassAt", () => {
  it("gives the member the bass gives the chord at the event", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 1, noteId: G2 },
      ]),
    };
    expect(memberInBassAt(tonic, 2)).toBe(2);
  });
});

describe("bassNoteOf", () => {
  it("gives the note of the bass the chord is heard over", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [{ from: 0, noteId: G2 }]),
    };
    expect(bassNoteOf(heard, tonic)?.midi).toBe(43);
  });

  it("gives the observed bass where the chord is heard over none", () => {
    const tonic = { ...chordForTest("C", [0, 3]), basses: [] };
    expect(bassNoteOf(heard, tonic)?.midi).toBe(48);
  });
});
