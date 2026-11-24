import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  bassDoubtsOf,
  bassDoubtsSetRight,
  doubtsOf,
  isDoubtedInRootPosition,
  isRootPositionSetRightBy,
  isUsualOverThird,
  standingDoubts,
} from "#state/harmonicAnalysis/engine/layers/chords/openingDoubts.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** The notes of a passage that strikes the named notes together, the first in the left hand, from the lowest up. */
function struck(...names: readonly string[]) {
  return [...observedStruck(names).notes].sort(
    (one, other) => one.midi - other.midi,
  );
}

function observedStruck(names: readonly string[]) {
  return observe(
    stepsOf([
      {
        at: 0,
        notes: names.map((name, index) => ({
          name,
          length: 1 / 4,
          hand: index === 0 ? ("LeftHand" as const) : undefined,
        })),
      },
    ]),
  );
}

const inC = { keys: [key("C")], likeliestKey: key("C"), sounding: [] };

describe("doubtsOf", () => {
  it("doubts a triad heard without its root", () => {
    expect(doubtsOf(chord("A", "Minor"), struck("C4", "E4"), inC)).toEqual([0]);
  });

  it("does not doubt a diminished triad heard from its root and third where the key holds its fifth", () => {
    expect(
      doubtsOf(chord("B", "Diminished"), struck("B3", "D4"), {
        ...inC,
        likeliestKey: key("A", "Minor"),
      }),
    ).toEqual([]);
  });

  it("doubts a minor triad heard from its root and third where the key leaves out its fifth", () => {
    expect(doubtsOf(chord("B", "Minor"), struck("B3", "D4"), inC)).toEqual([2]);
  });

  it("doubts a triad heard without its third where no key being heard holds it", () => {
    expect(doubtsOf(chord("E"), struck("E3", "B3"), inC)).toEqual([1]);
  });

  it("doubts a triad heard without its third where a note outside it sounds", () => {
    const notes = struck("C3", "G3", "F4");
    expect(
      doubtsOf(chord("C"), notes.slice(0, 2), { ...inC, sounding: notes }),
    ).toEqual([1]);
  });

  it("doubts a seventh chord heard only from the notes of a triad, by the member it leaves out", () => {
    expect(
      doubtsOf(chord("D", "MinorSeventh"), struck("F3", "A3", "C4"), inC),
    ).toEqual([0]);
  });
});

describe("bassDoubtsOf", () => {
  const [g, c] = struck("G2", "C4");

  it("doubts a triad heard without its third over its fifth newly placed in the beat once", () => {
    expect(
      bassDoubtsOf(
        chord("C"),
        [g, c].flatMap((each) => each ?? []),
        g,
        true,
      ),
    ).toEqual([1]);
  });

  it("doubts it twice over a fifth held or struck again from before the beat", () => {
    expect(
      bassDoubtsOf(
        chord("C"),
        [g, c].flatMap((each) => each ?? []),
        g,
        false,
      ),
    ).toEqual([1, 1]);
  });

  it("does not doubt it over its root", () => {
    const notes = struck("C3", "G3");
    expect(bassDoubtsOf(chord("C"), notes, notes[0], false)).toEqual([]);
  });

  it("does not doubt a chord heard without its third over a bass outside it, as over a pedal point", () => {
    const [bass, ...upper] = struck("Bb2", "A4", "Eb5", "Gb5");
    expect(
      bassDoubtsOf(chord("A", "DiminishedSeventh"), upper, bass, false),
    ).toEqual([]);
  });

  it("doubts a triad heard without its third from two notes over a bass outside it", () => {
    const [bass, ...upper] = struck("Eb3", "Db4", "Ab4");
    expect(bassDoubtsOf(chord("Db"), upper, bass, false)).toEqual([1, 1]);
  });

  it("does not doubt a triad whose third is the bass", () => {
    const notes = struck("E3", "G3");
    expect(bassDoubtsOf(chord("C"), notes.slice(1), notes[0], true)).toEqual(
      [],
    );
  });
});

describe("standingDoubts", () => {
  const observations = observedStruck(["C3", "E3", "G3"]);
  const heard = heardUpTo(observations, 0);
  const notes = struck("C3", "E3", "G3");
  const doubted = (memberIds: readonly number[]) => ({
    ...chordForTest("chord:0:C", [0, undefined]),
    doubts: [1, 2],
    memberIds,
  });

  it("keeps a doubt whose member has not been heard", () => {
    expect(standingDoubts(heard, doubted([notes[0]?.id ?? -1]))).toEqual([
      1, 2,
    ]);
  });

  it("lifts a doubt once its member is heard", () => {
    expect(standingDoubts(heard, doubted([notes[1]?.id ?? -1]))).toEqual([2]);
  });
});

describe("isDoubtedInRootPosition", () => {
  it("doubts iii of a major key", () => {
    expect(isDoubtedInRootPosition(chord("E", "Minor"), [key("C")])).toBe(true);
  });

  it("doubts iii⁷ of a major key", () => {
    expect(
      isDoubtedInRootPosition(chord("E", "MinorSeventh"), [key("C")]),
    ).toBe(true);
  });

  it("does not doubt a major triad on the third degree of a major key", () => {
    expect(isDoubtedInRootPosition(chord("E"), [key("C")])).toBe(false);
  });

  it("does not doubt III of a minor key", () => {
    expect(isDoubtedInRootPosition(chord("Eb"), [key("C", "Minor")])).toBe(
      false,
    );
  });

  it("does not doubt a chord on another degree", () => {
    expect(isDoubtedInRootPosition(chord("A", "Minor"), [key("C")])).toBe(
      false,
    );
  });

  it("does not doubt a chord that is not iii in another major key being heard", () => {
    expect(
      isDoubtedInRootPosition(chord("E", "Minor"), [key("C"), key("G")]),
    ).toBe(false);
  });

  it("does not doubt a chord that is another degree in a minor key being heard", () => {
    expect(
      isDoubtedInRootPosition(chord("E", "Minor"), [
        key("C"),
        key("A", "Minor"),
      ]),
    ).toBe(false);
  });

  it("doubts it where a minor key being heard does not hold it", () => {
    expect(
      isDoubtedInRootPosition(chord("E", "Minor"), [
        key("C"),
        key("F", "Minor"),
      ]),
    ).toBe(true);
  });

  it("does not doubt a chord where no major key is being heard", () => {
    expect(isDoubtedInRootPosition(chord("E", "Minor"), [])).toBe(false);
  });
});

describe("isUsualOverThird", () => {
  it("holds for the tonic triad of a major key", () => {
    expect(isUsualOverThird(chord("C"), key("C"))).toBe(true);
  });

  it("does not hold for a triad on another degree", () => {
    expect(isUsualOverThird(chord("G"), key("C"))).toBe(false);
  });

  it("does not hold for the tonic triad of a minor key", () => {
    expect(isUsualOverThird(chord("C", "Minor"), key("C", "Minor"))).toBe(
      false,
    );
  });

  it("does not hold for a seventh chord on the tonic", () => {
    expect(isUsualOverThird(chord("C", "MajorSeventh"), key("C"))).toBe(false);
  });

  it("does not hold before any key is likeliest", () => {
    expect(isUsualOverThird(chord("C"), undefined)).toBe(false);
  });
});

describe("bassDoubtsSetRight", () => {
  const observations = observedStruck(["E3", "G3"]);
  const heard = heardUpTo(observations, 0);
  const rootless = {
    ...chordForTest("chord:0:C", [0, undefined]),
    doubts: [0],
  };

  it("sets right the missing root of the tonic of the likeliest key over its third", () => {
    expect(bassDoubtsSetRight(heard, rootless, key("C"), 4)).toBe(1);
  });

  it("sets nothing right over another member", () => {
    expect(bassDoubtsSetRight(heard, rootless, key("C"), 7)).toBe(0);
  });

  it("sets nothing right where the chord is not the tonic of the likeliest key", () => {
    expect(bassDoubtsSetRight(heard, rootless, key("G"), 4)).toBe(0);
  });

  it("sets nothing right once the root is heard", () => {
    expect(
      bassDoubtsSetRight(heard, { ...rootless, doubts: [] }, key("C"), 4),
    ).toBe(0);
  });
});

describe("isRootPositionSetRightBy", () => {
  it("is set right by a chord whose root lies a fifth below", () => {
    expect(
      isRootPositionSetRightBy(chord("E", "Minor"), chord("A", "Minor")),
    ).toBe(true);
  });

  it("is set right by a major chord whose root lies a fifth below, as in a sequence", () => {
    expect(isRootPositionSetRightBy(chord("E", "Minor"), chord("A"))).toBe(
      true,
    );
  });

  it("is not set right by a chord on another root", () => {
    expect(isRootPositionSetRightBy(chord("E", "Minor"), chord("F"))).toBe(
      false,
    );
  });
});
