// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  measureLength,
  removeCutTimeSymbols,
  writeAttributesInEffect,
} from "#web/excerpt-attributes.ts";

/** Parses measure bodies into measures of one part, and returns the last one with those before it. */
function lastMeasureOf(...bodies: string[]): {
  earlier: Element[];
  measure: Element;
} {
  const xml = `<part>${bodies.map((body) => `<measure>${body}</measure>`).join("")}</part>`;
  const measures = [
    ...new DOMParser()
      .parseFromString(xml, "application/xml")
      .querySelectorAll("measure"),
  ];
  const measure = measures.pop();
  if (!measure) throw new Error("No measures given");
  return { earlier: measures, measure };
}

const opening =
  '<attributes><divisions>4</divisions><key><fifths>2</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes><note/>';
const bassToTreble =
  '<note/><attributes><clef number="2"><sign>G</sign><line>2</line></clef></attributes><note/>';
const keyOfF = "<attributes><key><fifths>-1</fifths></key></attributes><note/>";

describe("writeAttributesInEffect", () => {
  it("carries a clef change from an earlier measure", () => {
    const { earlier, measure } = lastMeasureOf(
      opening,
      bassToTreble,
      "<note/>",
    );
    writeAttributesInEffect(earlier, measure);
    expect(measure.querySelector('clef[number="2"] > sign')?.textContent).toBe(
      "G",
    );
  });

  it("leaves a clef change in the middle of the measure where it is", () => {
    const { earlier, measure } = lastMeasureOf(opening, bassToTreble);
    writeAttributesInEffect(earlier, measure);
    expect(
      measure.querySelector('attributes:first-child > clef[number="2"] > sign')
        ?.textContent,
    ).toBe("F");
  });

  it("writes common time when the source never states a time signature", () => {
    const { earlier, measure } = lastMeasureOf(keyOfF, "<note/>");
    writeAttributesInEffect(earlier, measure);
    expect(measure.querySelector("time")?.textContent).toBe("44");
  });

  it("merges the measure's own leading attributes into one element", () => {
    const { earlier, measure } = lastMeasureOf(opening, keyOfF);
    writeAttributesInEffect(earlier, measure);
    expect(measure.querySelectorAll("attributes").length).toBe(1);
  });

  it("prefers the measure's own key to the earlier one", () => {
    const { earlier, measure } = lastMeasureOf(opening, keyOfF);
    writeAttributesInEffect(earlier, measure);
    expect(measure.querySelector("fifths")?.textContent).toBe("-1");
  });
});

describe("measureLength", () => {
  it("measures 3/4 with four divisions to a quarter note as twelve", () => {
    const { earlier, measure } = lastMeasureOf(opening);
    expect(measureLength(writeAttributesInEffect(earlier, measure))).toBe(12);
  });

  it("adds up compound beats such as 3+2/8", () => {
    const { earlier, measure } = lastMeasureOf(
      "<attributes><divisions>2</divisions><time><beats>3+2</beats><beat-type>8</beat-type></time></attributes>",
    );
    expect(measureLength(writeAttributesInEffect(earlier, measure))).toBe(5);
  });

  it("gives no length without a time signature", () => {
    const state = {
      divisions: 1,
      key: null,
      time: null,
      staves: null,
      clefs: new Map(),
    };
    expect(measureLength(state)).toBeNull();
  });
});

describe("removeCutTimeSymbols", () => {
  it("drops the cut-time symbol", () => {
    const { earlier, measure } = lastMeasureOf(
      '<attributes><time symbol="cut"><beats>4</beats><beat-type>4</beat-type></time></attributes>',
    );
    removeCutTimeSymbols([...earlier, measure]);
    expect(measure.querySelector("time")?.hasAttribute("symbol")).toBe(false);
  });

  it("keeps the common-time symbol", () => {
    const { earlier, measure } = lastMeasureOf(
      '<attributes><time symbol="common"><beats>4</beats><beat-type>4</beat-type></time></attributes>',
    );
    removeCutTimeSymbols([...earlier, measure]);
    expect(measure.querySelector("time")?.getAttribute("symbol")).toBe(
      "common",
    );
  });
});
