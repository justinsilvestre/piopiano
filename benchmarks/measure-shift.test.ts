import { describe, expect, it } from "vitest";
import { shiftedTable, shiftedText } from "./measure-shift.ts";

const FROM_174 = { shiftFrom: 174, by: 2 };

describe("shiftedText", () => {
  it("moves the number of a measure line from the measure on", () => {
    expect(shiftedText("m174 I b2 V", FROM_174)).toBe("m176 I b2 V");
  });

  it("leaves a measure line before the measure as it is", () => {
    expect(shiftedText("m173 V", FROM_174)).toBe("m173 V");
  });

  it("moves both ends of the measures a line copies to", () => {
    expect(shiftedText("m174-188 = m1-15", FROM_174)).toBe("m176-190 = m1-15");
  });

  it("moves the measures a line copies from, where they are after the measure", () => {
    expect(shiftedText("m223-224 = m221-222", FROM_174)).toBe(
      "m225-226 = m223-224",
    );
  });

  it("moves the measures of a pedal point", () => {
    expect(shiftedText("Pedal: A m170 m180", FROM_174)).toBe(
      "Pedal: A m170 m182",
    );
  });

  it("leaves other lines as they are", () => {
    expect(shiftedText("Note: see m200", FROM_174)).toBe("Note: see m200");
  });
});

describe("shiftedTable", () => {
  const table = (...numbers: readonly number[]) =>
    ["mc\tmn\tlabel", ...numbers.map((mn) => `${mn + 3}\t${mn}\tI`)].join("\n");

  it("moves the numbers in the mn column from the measure on", () => {
    expect(shiftedTable(table(173, 174, 250), FROM_174)).toBe(
      ["mc\tmn\tlabel", "176\t173\tI", "177\t176\tI", "253\t252\tI"].join("\n"),
    );
  });

  it("leaves a table with no mn column as it is", () => {
    expect(shiftedTable("mc\tlabel\n174\tI", FROM_174)).toBe(
      "mc\tlabel\n174\tI",
    );
  });
});
