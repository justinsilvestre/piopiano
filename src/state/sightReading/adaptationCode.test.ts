import * as AdaptationCode from "#state/sightReading/adaptationCode.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";

function roundTrip(adaptations: readonly Adaptation[]): Adaptation[] {
  return AdaptationCode.toAdaptations(
    AdaptationCode.fromAdaptations(adaptations),
  );
}

describe("SightReading.AdaptationCode", () => {
  it("codes no adaptation as 0", () => {
    expect(AdaptationCode.fromAdaptations([])).toEqual(0);
  });

  it("keeps a transposition", () => {
    expect(
      roundTrip([
        { kind: "Transposed", semitones: -5, targetFifths: 7, mode: "Major" },
      ]),
    ).toEqual([
      { kind: "Transposed", semitones: -5, targetFifths: 7, mode: "Major" },
    ]);
  });

  it("keeps the mode of a transposition of music in a minor key", () => {
    expect(
      roundTrip([
        { kind: "Transposed", semitones: 3, targetFifths: -1, mode: "Minor" },
      ]),
    ).toEqual([
      { kind: "Transposed", semitones: 3, targetFifths: -1, mode: "Minor" },
    ]);
  });

  it("keeps one hand", () => {
    expect(roundTrip([{ kind: "OneHand", value: "LeftHand" }])).toEqual([
      { kind: "OneHand", value: "LeftHand" },
    ]);
  });

  it("keeps a transposition followed by one hand", () => {
    expect(
      roundTrip([
        { kind: "Transposed", semitones: 6, targetFifths: -7, mode: "Major" },
        { kind: "OneHand", value: "RightHand" },
      ]),
    ).toEqual([
      { kind: "Transposed", semitones: 6, targetFifths: -7, mode: "Major" },
      { kind: "OneHand", value: "RightHand" },
    ]);
  });

  it("keeps an augmentation and the top voice before a transposition and one hand", () => {
    const adaptations = [
      { kind: "Augmented" },
      { kind: "TopVoiceOnly" },
      { kind: "Transposed", semitones: 2, targetFifths: 2, mode: "Major" },
      { kind: "OneHand", value: "RightHand" },
    ] satisfies Adaptation[];
    expect(roundTrip(adaptations)).toEqual(adaptations);
  });

  it("keeps the top voice alone", () => {
    expect(roundTrip([{ kind: "TopVoiceOnly" }])).toEqual([
      { kind: "TopVoiceOnly" },
    ]);
  });

  it("keeps ornament removal, chord thinning, and an octave shift after the top voice", () => {
    const adaptations = [
      { kind: "TopVoiceOnly" },
      { kind: "OrnamentsRemoved" },
      { kind: "ThinnedChords" },
      { kind: "OctaveShift", hand: "LeftHand", octaves: 1 },
      { kind: "OneHand", value: "LeftHand" },
    ] satisfies Adaptation[];
    expect(roundTrip(adaptations)).toEqual(adaptations);
  });

  it("keeps an octave shift of the right hand down", () => {
    expect(
      roundTrip([{ kind: "OctaveShift", hand: "RightHand", octaves: -1 }]),
    ).toEqual([{ kind: "OctaveShift", hand: "RightHand", octaves: -1 }]);
  });
});
