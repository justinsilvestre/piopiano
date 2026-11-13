import { chord, note, step } from "#state/fixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as OctaveShift from "#state/sightReading/octaveShift.ts";
import * as Reworking from "#state/sightReading/reworking.ts";

function trilled(hand: Hand, midi: number): Note {
  return { ...note(hand, midi), ornament: "Trill" };
}

function adaptationsOf(steps: readonly Step[]): Adaptation[][] {
  return Reworking.lightenings(
    Reworking.removalsOf(steps),
    OctaveShift.choose(OctaveShift.placementOf(steps)),
  ).map((added) => [{ kind: "TopVoiceOnly" }, ...added]);
}

const ornamentsRemoved = { kind: "OrnamentsRemoved" } satisfies Adaptation;
const thinnedChords = { kind: "ThinnedChords" } satisfies Adaptation;
const topVoiceOnly = { kind: "TopVoiceOnly" } satisfies Adaptation;
const rightHandDown = {
  kind: "OctaveShift",
  hand: "RightHand",
  octaves: -1,
} satisfies Adaptation;

describe("SightReading.Reworking.lightenings", () => {
  it("adds nothing to plain music", () => {
    expect(
      adaptationsOf([
        step(0, 0, [note("RightHand", 67), note("LeftHand", 48)]),
      ]),
    ).toEqual([]);
  });

  it("takes away ornaments alone, thins chords alone, and then does both, after the reworking's own adaptations", () => {
    expect(
      adaptationsOf([
        step(0, 0, [
          trilled("RightHand", 67),
          ...chord("LeftHand", [48, 52, 55]),
        ]),
      ]),
    ).toEqual([
      [topVoiceOnly, ornamentsRemoved],
      [topVoiceOnly, thinnedChords],
      [topVoiceOnly, ornamentsRemoved, thinnedChords],
    ]);
  });

  it("moves a hand off leger lines alone and then with each set of removals", () => {
    expect(
      adaptationsOf([
        step(0, 0, [
          trilled("RightHand", 88),
          ...chord("LeftHand", [48, 52, 55]),
        ]),
      ]).slice(3),
    ).toEqual([
      [topVoiceOnly, rightHandDown],
      [topVoiceOnly, ornamentsRemoved, rightHandDown],
      [topVoiceOnly, thinnedChords, rightHandDown],
      [topVoiceOnly, ornamentsRemoved, thinnedChords, rightHandDown],
    ]);
  });

  it("moves a hand off leger lines both alone and after the removals", () => {
    expect(
      adaptationsOf([
        step(0, 0, [note("RightHand", 88), ...chord("LeftHand", [48, 52, 55])]),
      ]),
    ).toEqual([
      [topVoiceOnly, thinnedChords],
      [topVoiceOnly, rightHandDown],
      [topVoiceOnly, thinnedChords, rightHandDown],
    ]);
  });

  it("moves a hand off leger lines on its own when nothing else is needed", () => {
    expect(
      adaptationsOf([
        step(0, 0, [note("RightHand", 88), note("LeftHand", 48)]),
      ]),
    ).toEqual([[topVoiceOnly, rightHandDown]]);
  });
});
