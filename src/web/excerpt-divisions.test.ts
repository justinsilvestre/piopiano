// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { useCommonDivisions } from "#web/excerpt-divisions.ts";

function partsOf(xml: string): Element[] {
  const root = new DOMParser().parseFromString(
    xml,
    "application/xml",
  ).documentElement;
  return [...root.querySelectorAll("part")];
}

function texts(parts: Element[], selector: string): string[] {
  return parts.flatMap((part) =>
    [...part.querySelectorAll(selector)].map((each) => each.textContent ?? ""),
  );
}

const thirdsAndHalves = `<score-partwise>
  <part id="P1"><measure><attributes><divisions>3</divisions></attributes><note><duration>3</duration></note></measure></part>
  <part id="P2">
    <measure><attributes><divisions>2</divisions></attributes><note><duration>1</duration></note><backup><duration>1</duration></backup></measure>
    <measure><attributes><divisions>1</divisions></attributes><note><duration>1</duration></note></measure>
  </part>
</score-partwise>`;

describe("useCommonDivisions", () => {
  it("states the least common multiple of every division", () => {
    const parts = partsOf(thirdsAndHalves);
    useCommonDivisions(parts);
    expect(texts(parts, "divisions")).toEqual(["6", "6", "6"]);
  });

  it("scales each duration by the division in effect where it is written", () => {
    const parts = partsOf(thirdsAndHalves);
    useCommonDivisions(parts);
    expect(texts(parts, "duration")).toEqual(["6", "3", "3", "6"]);
  });
});
