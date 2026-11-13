import { describe, expect, it } from "vitest";
import {
  placementOf,
  type Rect,
  wordingOf,
} from "#state/page/harmonicAnalysisExplanation.ts";

const viewport = { width: 1000, height: 800 };
const topic = { kind: "ReadingsHelp" } as const;
const placed = (anchor: Rect) => placementOf({ topic, anchor, viewport });

describe("placementOf", () => {
  it("puts the popover below an anchor high on the screen", () => {
    expect(placed({ left: 100, top: 100, right: 140, bottom: 120 })).toEqual({
      kind: "Below",
      left: 100,
      width: 340,
      maxHeight: 666,
      top: 126,
    });
  });

  it("puts the popover above an anchor low on the screen", () => {
    expect(placed({ left: 100, top: 700, right: 140, bottom: 720 })).toEqual({
      kind: "Above",
      left: 100,
      width: 340,
      maxHeight: 686,
      bottom: 106,
    });
  });

  it("keeps the popover inside the right edge", () => {
    expect(placed({ left: 950, top: 100, right: 990, bottom: 120 }).left).toBe(
      652,
    );
  });

  it("narrows the popover to fit a narrow viewport", () => {
    expect(
      placementOf({
        topic,
        anchor: { left: 10, top: 10, right: 20, bottom: 20 },
        viewport: { width: 300, height: 600 },
      }).width,
    ).toBe(284);
  });
});

describe("wordingOf", () => {
  it("names a term by its glossary entry", () => {
    expect(wordingOf({ kind: "Term", term: "Triad" }).name).toBe("Triad");
  });

  it("names the help for the ways of hearing the passage", () => {
    expect(wordingOf(topic).name).toBe("Ways of hearing the passage");
  });
});
