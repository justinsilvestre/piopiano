import { describe, expect, it } from "vitest";
import {
  chord,
  key,
  spelled,
} from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import type { ExpertChord } from "../references/chord-of-numeral.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import {
  chordOfHeard,
  chordOfLabel,
  chordSegmentationOf,
  heardStretchesOf,
  labelStretchesOf,
} from "./chord-segmentation.ts";
import type { Heard } from "./heard-at.ts";

const C_MAJOR = key("C");

const heard = (
  root: string | undefined,
  quality: Parameters<typeof chord>[1] = "Major",
  inversion = 0,
): Heard => ({
  key: C_MAJOR,
  chord: root === undefined ? undefined : chord(root, quality),
  inversion,
  numeral: undefined,
});

const expertChord = (
  root: string,
  inversion = 0,
  quality: ExpertChord["quality"] = "Major",
): ExpertChord => ({
  root: spelled(root),
  quality,
  hasSeventh: false,
  inversion,
});

const label = (
  onset: number,
  end: number,
  root: string | undefined,
): PlacedLabel => ({
  measure: 1,
  beat: 1,
  key: C_MAJOR,
  numeral: "",
  chord: root === undefined ? undefined : expertChord(root),
  onset,
  end,
});

describe("chordOfHeard", () => {
  it("names a seventh chord by its root and triad", () => {
    expect(chordOfHeard(heard("G", "DominantSeventh"))).toBe(
      chordOfHeard(heard("G")),
    );
  });

  it("names a tonic six-four as the dominant", () => {
    expect(chordOfHeard(heard("C", "Major", 2))).toBe(chordOfHeard(heard("G")));
  });

  it("names an inverted chord as the chord", () => {
    expect(chordOfHeard(heard("F", "Major", 1))).toBe(chordOfHeard(heard("F")));
  });

  it("tells a minor triad from a major one on the same root", () => {
    expect(chordOfHeard(heard("D", "Minor"))).not.toBe(
      chordOfHeard(heard("D")),
    );
  });

  it("names no chord apart from every chord", () => {
    expect(chordOfHeard(heard(undefined))).toBe("none");
  });
});

describe("chordOfLabel", () => {
  it("names a tonic six-four as the dominant, as the heard chord is named", () => {
    expect(chordOfLabel({ key: C_MAJOR, chord: expertChord("C", 2) })).toBe(
      chordOfHeard(heard("G")),
    );
  });

  it("names a label with no chord as no chord", () => {
    expect(chordOfLabel({ key: C_MAJOR, chord: undefined })).toBe("none");
  });
});

describe("heardStretchesOf", () => {
  it("runs each event to the next one and the last to the end", () => {
    expect(
      heardStretchesOf([heard("C"), heard("G")], [0, 1], 3).map(
        ({ start, end }) => [start, end],
      ),
    ).toEqual([
      [0, 1],
      [1, 3],
    ]);
  });
});

describe("labelStretchesOf", () => {
  it("keeps each label's time", () => {
    expect(
      labelStretchesOf([label(0, 1, "C"), label(1, 2, "G")]).map(
        ({ start, end }) => [start, end],
      ),
    ).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });
});

describe("chordSegmentationOf", () => {
  const experts = [
    { name: "One", labels: [label(0, 4, "C")] },
    { name: "Other", labels: [label(0, 2, "C"), label(2, 4, "F")] },
  ];
  const flickering = [heard("C"), heard("G"), heard("C"), heard("G")];

  it("scores the preferred chords at the time against each expert", () => {
    expect(
      chordSegmentationOf(experts, {
        atTheTime: flickering,
        hindsight: [heard("C"), heard("C"), heard("C"), heard("C")],
        onsets: [0, 1, 2, 3],
        end: 4,
      })[0]?.atTheTime,
    ).toEqual({ time: 4, overSegmentation: 3, underSegmentation: 0 });
  });

  it("scores the preferred chords in hindsight against each expert", () => {
    expect(
      chordSegmentationOf(experts, {
        atTheTime: flickering,
        hindsight: [heard("C"), heard("C"), heard("C"), heard("C")],
        onsets: [0, 1, 2, 3],
        end: 4,
      })[1]?.hindsight,
    ).toEqual({ time: 4, overSegmentation: 0, underSegmentation: 2 });
  });

  it("scores the other expert against each expert", () => {
    expect(
      chordSegmentationOf(experts, {
        atTheTime: flickering,
        hindsight: flickering,
        onsets: [0, 1, 2, 3],
        end: 4,
      })[0]?.otherExpert,
    ).toEqual({ time: 4, overSegmentation: 2, underSegmentation: 0 });
  });

  it("has no other expert to score where there is one expert", () => {
    expect(
      chordSegmentationOf(experts.slice(0, 1), {
        atTheTime: flickering,
        hindsight: flickering,
        onsets: [0, 1, 2, 3],
        end: 4,
      })[0]?.otherExpert,
    ).toBeUndefined();
  });
});
