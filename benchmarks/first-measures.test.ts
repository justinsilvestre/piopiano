import { describe, expect, it } from "vitest";
import { firstMeasuresOf } from "./first-measures.ts";

const part = (id: string) =>
  `<part id="${id}">${'<measure number="1"><note/></measure>'.repeat(3)}</part>`;

describe("firstMeasuresOf", () => {
  it("keeps the first measures of each part", () => {
    expect(
      firstMeasuresOf(
        `<score-partwise>${part("P1")}${part("P2")}</score-partwise>`,
        1,
      ),
    ).toBe(
      '<score-partwise><part id="P1"><measure number="1"><note/></measure></part><part id="P2"><measure number="1"><note/></measure></part></score-partwise>',
    );
  });
});
