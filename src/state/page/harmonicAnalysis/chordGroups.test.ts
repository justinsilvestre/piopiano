import { describe, expect, it } from "vitest";
import {
  chordGroupsOf,
  type Sonority,
} from "#state/page/harmonicAnalysis/chordGroups.ts";

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

function sonority(
  id: string,
  [start, end]: readonly [number, number],
  pitchClasses: readonly number[],
): Sonority {
  return {
    id,
    label: id,
    start,
    end,
    pitchClasses,
    pitchNames: new Map(pitchClasses.map((each) => [each, NAMES[each] ?? ""])),
    parts: [],
  };
}

const G_MAJOR_SEVENTH = [7, 11, 2, 6];
const G_MAJOR = [7, 11, 2];
const E_MINOR_SEVENTH = [4, 7, 11, 2];
const A_MINOR = [9, 0, 4];

const heardG = sonority("G", [0, 2], G_MAJOR);

function idsOf(groups: readonly (readonly Sonority[])[]): string[][] {
  return groups.map((group) => group.map((each) => each.id));
}

describe("chordGroupsOf", () => {
  it("gathers rivals that read the notes heard with one note more or fewer", () => {
    const rivals = [
      sonority("Gmaj7", [0, 2], G_MAJOR_SEVENTH),
      sonority("Em7", [0, 2], E_MINOR_SEVENTH),
    ];
    expect(idsOf(chordGroupsOf([heardG], rivals))).toEqual([["Gmaj7", "Em7"]]);
  });

  it("gathers a rival that reads the notes of another rival in the group", () => {
    const rivals = [
      sonority("Gmaj7", [0, 2], G_MAJOR_SEVENTH),
      sonority("Bm", [1, 2], [11, 2, 6]),
    ];
    expect(idsOf(chordGroupsOf([heardG], rivals))).toEqual([["Gmaj7", "Bm"]]);
  });

  it("leaves out a rival that reads other notes", () => {
    const rivals = [
      sonority("Gmaj7", [0, 2], G_MAJOR_SEVENTH),
      sonority("Em7", [0, 2], E_MINOR_SEVENTH),
      sonority("Am", [0, 2], A_MINOR),
    ];
    expect(idsOf(chordGroupsOf([heardG], rivals))).toEqual([["Gmaj7", "Em7"]]);
  });

  it("leaves out rivals of the same notes that lie elsewhere", () => {
    const rivals = [
      sonority("Gmaj7", [2, 4], G_MAJOR_SEVENTH),
      sonority("Em7", [2, 4], E_MINOR_SEVENTH),
    ];
    expect(chordGroupsOf([heardG], rivals)).toEqual([]);
  });

  it("leaves a lone rival of the notes heard to its own bar", () => {
    const rivals = [sonority("Gmaj7", [0, 2], G_MAJOR_SEVENTH)];
    expect(chordGroupsOf([heardG], rivals)).toEqual([]);
  });

  it("leaves rivals that read the same notes as each other but not as heard to their own bars", () => {
    const rivals = [
      sonority("Am", [0, 2], A_MINOR),
      sonority("Am7", [0, 2], [9, 0, 4, 7]),
      sonority("C6", [0, 2], [0, 4, 7, 9]),
    ];
    expect(idsOf(chordGroupsOf([heardG], rivals))).toEqual([]);
  });

  it("keeps the rivals of chords heard one after the other apart while none reaches across both", () => {
    const heard = [heardG, sonority("C", [2, 4], [0, 4, 7])];
    const rivals = [
      sonority("Gmaj7", [0, 2], G_MAJOR_SEVENTH),
      sonority("Em7", [0, 2], E_MINOR_SEVENTH),
      sonority("Am7", [2, 4], [9, 0, 4, 7]),
      sonority("C7", [2, 4], [0, 4, 7, 10]),
    ];
    expect(idsOf(chordGroupsOf(heard, rivals))).toEqual([
      ["Gmaj7", "Em7"],
      ["Am7", "C7"],
    ]);
  });
});
