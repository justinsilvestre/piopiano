import { describe, expect, it } from "vitest";
import { restsOnChangeLines, restsOnChangesOf } from "./rests-on-changes";

const saved = {
  Cadence: ["Numeral"],
  Key: [],
  Phrase: ["Cadence", "Phrase"],
};

describe("restsOnChangesOf", () => {
  it("finds no change between equal tables", () => {
    expect(restsOnChangesOf(saved, { ...saved })).toEqual([]);
  });

  it("gives the grounds a kind gained", () => {
    expect(
      restsOnChangesOf(saved, { ...saved, Cadence: ["Numeral", "Phrase"] }),
    ).toEqual([{ kind: "Cadence", gained: ["Phrase"], lost: [] }]);
  });

  it("gives the grounds a kind lost", () => {
    expect(restsOnChangesOf(saved, { ...saved, Phrase: ["Phrase"] })).toEqual([
      { kind: "Phrase", gained: [], lost: ["Cadence"] },
    ]);
  });

  it("gives a kind that appears, with its grounds", () => {
    expect(restsOnChangesOf(saved, { ...saved, Pedal: ["Chord"] })).toEqual([
      { kind: "Pedal", gained: ["Chord"], lost: [], presence: "Appeared" },
    ]);
  });

  it("gives a kind that disappears, with the grounds it had", () => {
    const { Cadence: _, ...without } = saved;
    expect(restsOnChangesOf(saved, without)).toEqual([
      {
        kind: "Cadence",
        gained: [],
        lost: ["Numeral"],
        presence: "Disappeared",
      },
    ]);
  });

  it("lists the changed kinds in alphabetical order", () => {
    expect(
      restsOnChangesOf(saved, {
        Cadence: [],
        Key: ["Chord"],
        Phrase: ["Cadence", "Phrase"],
      }).map((each) => each.kind),
    ).toEqual(["Cadence", "Key"]);
  });
});

describe("restsOnChangeLines", () => {
  it("names what a kind gained and lost", () => {
    expect(
      restsOnChangeLines([
        { kind: "Cadence", gained: ["Phrase"], lost: ["Numeral"] },
      ]),
    ).toEqual(["Cadence: gained Phrase; lost Numeral"]);
  });

  it("names a kind that appears resting on nothing", () => {
    expect(
      restsOnChangeLines([
        { kind: "Pedal", gained: [], lost: [], presence: "Appeared" },
      ]),
    ).toEqual(["Pedal: appeared, resting on nothing"]);
  });

  it("names a kind that disappears with what it rested on", () => {
    expect(
      restsOnChangeLines([
        {
          kind: "Cadence",
          gained: [],
          lost: ["Numeral"],
          presence: "Disappeared",
        },
      ]),
    ).toEqual(["Cadence: disappeared; lost Numeral"]);
  });
});
