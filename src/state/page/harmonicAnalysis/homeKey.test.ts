import { describe, expect, it } from "vitest";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { homeKeyAt } from "#state/page/harmonicAnalysis/homeKey.ts";
import { keysByPlace } from "#state/page/harmonicAnalysis/keysForTest.ts";

const LAST = keysByPlace.events.length - 1;

/** The keys of `keysByPlace`, with A minor taken at the third event, in place of C major, by the best path through it. */
const asideFirst: Analysis = {
  ...keysByPlace,
  events: keysByPlace.events.map((event, index) =>
    index === 2
      ? {
          ...event,
          rankings: {
            Key: {
              best: [{ id: "home", from: 0, to: 3 }],
              alternatives: [
                {
                  id: "aside",
                  shortfall: 1,
                  detour: {
                    keptBefore: 0,
                    own: [{ id: "aside", from: 0, to: 3 }],
                    rejoinsAt: 1,
                  },
                },
              ],
              margin: 6,
            },
          },
        }
      : event,
  ),
};

describe("homeKeyAt", () => {
  it("takes the key the most likely way of hearing begins in", () => {
    expect(homeKeyAt(keysByPlace, LAST, undefined)).toEqual(key("C"));
  });

  it("takes the key a chosen rival's way of hearing begins in", () => {
    expect(homeKeyAt(asideFirst, 2, "aside")).toEqual(key("A", "Minor"));
  });

  it("finds the key a hand-written analysis begins in", () => {
    expect(homeKeyAt(clementiSonatina, 0, undefined)).toEqual(key("C"));
  });
});
