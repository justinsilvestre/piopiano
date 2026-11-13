import { describe, expect, it } from "vitest";
import { pianoStaffIds } from "#web/piano-staves.ts";

describe("pianoStaffIds", () => {
  it("takes the staves of the first instrument", () => {
    expect(
      pianoStaffIds([
        { name: "Piano", staffIds: [1, 2] },
        { name: "Violin", staffIds: [3] },
      ]),
    ).toEqual([1, 2]);
  });

  it("joins a piano written as two single-staff parts of the same name", () => {
    expect(
      pianoStaffIds([
        { name: "piano", staffIds: [1] },
        { name: "piano", staffIds: [2] },
      ]),
    ).toEqual([1, 2]);
  });

  it("leaves out a second single-staff part of another name", () => {
    expect(
      pianoStaffIds([
        { name: "Flute", staffIds: [1] },
        { name: "Piano", staffIds: [2] },
      ]),
    ).toEqual([1]);
  });
});
