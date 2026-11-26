import { describe, expect, it } from "vitest";
import { isHeardFromBeatOverItsBass } from "#state/harmonicAnalysis/engine/layers/chords/earlierBeatBass.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
  type TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** Whether the chord opened at the last event is heard from the given event over its bass. */
function isHeardFrom(
  events: readonly TestEvent[],
  heardChord: ReturnType<typeof chord>,
  beat: number,
): boolean {
  const start = events.length - 1;
  const heard = heardUpTo(observe(stepsOf(events)), start);
  return isHeardFromBeatOverItsBass(heard, heardChord, {
    beat,
    start,
    pedal: undefined,
  });
}

const D7 = chord("D", "DominantSeventh");

/** C over C3 on the fourth beat, then on the downbeat the right hand's B♭5 over the given left-hand notes, then B♭3 under C, E and G. */
const seventhOverBass = (onTheBeat: readonly TestNote[]): TestEvent[] => [
  {
    at: 3 / 4,
    notes: [left("C3", 1 / 8), right("E4", 1 / 4), right("G4", 1 / 4)],
  },
  { at: 1, notes: [...onTheBeat, right("Bb5", 1 / 4)] },
  {
    at: 5 / 4,
    notes: [
      left("Bb3", 1 / 4),
      right("C4", 1 / 4),
      right("E4", 1 / 4),
      right("G4", 1 / 4),
    ],
  },
];

/** B♭2 under G minor, then G3 on the downbeat under E4, then C5, with G3 lasting the given length. */
const fifthOnTheBeat = (length: number): TestEvent[] => [
  {
    at: 3 / 4,
    notes: [left("Bb2", 1 / 4), right("D4", 1 / 4), right("G4", 1 / 4)],
  },
  { at: 1, notes: [left("G3", length), right("E4", 1 / 2)] },
  { at: 5 / 4, notes: [right("C5", 1 / 4)] },
];

/** D3 and A4 on the downbeat under the note given, then F♯5. */
const toTheThird = (onTheBeat: string): TestEvent[] => [
  {
    at: 1,
    notes: [left("D3", 1 / 2), right("A4", 1 / 2), right(onTheBeat, 1 / 4)],
  },
  { at: 5 / 4, notes: [right("F#5", 1 / 4)] },
];

describe("isHeardFromBeatOverItsBass", () => {
  it("hears a chord from the beat where its bass is struck there under the notes that arrive later", () => {
    const events: TestEvent[] = [
      { at: 1, notes: [left("F#3", 1 / 2), right("A4", 1 / 4)] },
      { at: 5 / 4, notes: [right("D4", 1 / 4), right("C5", 1 / 4)] },
    ];
    expect(isHeardFrom(events, D7, 0)).toBe(true);
  });

  it("hears no chord from the beat where the bass there moves when the chord's notes arrive", () => {
    const events: TestEvent[] = [
      { at: 1, notes: [left("E4", 1 / 4), right("G4", 1 / 2)] },
      { at: 5 / 4, notes: [left("C#4", 1 / 4), right("E5", 1 / 4)] },
    ];
    expect(isHeardFrom(events, chord("C#", "Diminished"), 0)).toBe(false);
  });

  it("hears a chord from the beat where the bass's hand rests there", () => {
    expect(
      isHeardFrom(seventhOverBass([]), chord("C", "DominantSeventh"), 1),
    ).toBe(true);
  });

  it("hears no chord from the beat where the bass of the chord before is struck there", () => {
    expect(
      isHeardFrom(
        seventhOverBass([left("C3", 1 / 4)]),
        chord("C", "DominantSeventh"),
        1,
      ),
    ).toBe(false);
  });

  describe("where the bass on the beat is the fifth of a triad", () => {
    it("hears no chord from the beat where its root sounds alone where it opened", () => {
      expect(isHeardFrom(fifthOnTheBeat(1 / 4), chord("C"), 1)).toBe(false);
    });

    it("hears the chord from the beat where its fifth is still the lowest note where it opened", () => {
      expect(isHeardFrom(fifthOnTheBeat(1 / 2), chord("C"), 1)).toBe(true);
    });
  });

  describe("where a note outside the chord on the beat goes on to its third", () => {
    it("hears no chord from the beat where the note is the third with the same letter name", () => {
      expect(isHeardFrom(toTheThird("F5"), chord("D"), 0)).toBe(false);
    });

    it("hears the chord from the beat where the note is a second away", () => {
      expect(isHeardFrom(toTheThird("G5"), chord("D"), 0)).toBe(true);
    });
  });
});
