import { describe, expect, it } from "vitest";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { between, ended } from "#state/harmonicAnalysis/authoring.ts";
import { beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { detailsOf } from "#state/page/harmonicAnalysis/details.ts";
import { keysByPlace } from "#state/page/harmonicAnalysis/keysForTest.ts";
import { keyRankFinder } from "#state/page/harmonicAnalysis/lanePlacement.ts";
import { allRowsOf } from "#state/page/harmonicAnalysis/rowsForTest.ts";
import { type Bar, lanes } from "#state/page/harmonicAnalysis/timeline.ts";

const LAST = keysByPlace.events.length - 1;

function keyBarsAt(eventIndex: number): readonly Bar[] {
  return (
    lanes(
      keysByPlace,
      eventIndex,
      undefined,
      allRowsOf(keysByPlace, undefined).lanes,
    ).find((lane) => lane.layer === "Key")?.bars ?? []
  );
}

function keyBar(eventIndex: number, id: string): Bar | undefined {
  return keyBarsAt(eventIndex).find(
    (bar) => bar.dropped === undefined && bar.belief.hypothesis.id === id,
  );
}

function droppedBar(eventIndex: number): Bar | undefined {
  return keyBarsAt(eventIndex).find((bar) => bar.dropped !== undefined);
}

describe("lanes, for keys weighed by place", () => {
  describe("where the key preferred at the latest note began later than another", () => {
    it("puts the preferred key in the top row", () => {
      expect(keyBar(LAST, "away")?.row).toBe(0);
    });

    it("puts the earlier key beneath it", () => {
      expect(keyBar(LAST, "home")?.row).toBe(1);
    });

    it("lets the preferred key lead", () => {
      expect(keyBar(LAST, "away")?.leads).toBe(true);
    });

    it("does not let the earlier key lead", () => {
      expect(keyBar(LAST, "home")?.leads).toBe(false);
    });
  });

  describe("where a key offered earlier has been dropped", () => {
    it("draws a trace of it over the music it was offered for", () => {
      const bar = droppedBar(LAST);
      expect(bar && [bar.start, bar.end]).toEqual([0.5, 1]);
    });

    it("names the trace as the key heard at first", () => {
      expect(droppedBar(LAST)?.dropped?.label).toBe("A minor at first");
    });

    it("says why the key was offered", () => {
      expect(droppedBar(LAST)?.dropped?.reason).toContain(
        "the notes heard here fit A minor almost as well as C major.",
      );
    });

    it("says where the key was offered", () => {
      expect(droppedBar(LAST)?.dropped?.reason).toMatch(
        /^Offered at measure 2, beat 1:/,
      );
    });

    it("says where it was dropped and how the music is heard now", () => {
      expect(droppedBar(LAST)?.dropped?.reason).toContain(
        "Dropped at measure 3, beat 1. This music is now heard in C major.",
      );
    });

    it("puts the trace beneath the keys still held", () => {
      expect(droppedBar(LAST)?.row).toBe(2);
    });
  });

  describe("where a key held on is later heard to have ended earlier", () => {
    const homeEndedLate: Analysis = {
      ...keysByPlace,
      events: keysByPlace.events.map((event, index) =>
        index === 6
          ? {
              ...event,
              revisions: [
                ...event.revisions,
                { ...ended("home", between(0, 1)), standing: "Live" as const },
              ],
            }
          : event,
      ),
    };
    const traceOfHome = () =>
      lanes(homeEndedLate, LAST, undefined, new Map())
        .find((lane) => lane.layer === "Key")
        ?.bars.find(
          (bar) =>
            bar.dropped !== undefined && bar.belief.hypothesis.id === "home",
        );

    it("draws a trace over the music it was still heard in", () => {
      const bar = traceOfHome();
      expect(bar && [bar.start, bar.end]).toEqual([1, 1.5]);
    });

    it("says where it was offered and that it was still heard there", () => {
      expect(traceOfHome()?.dropped?.reason).toMatch(
        /^C major was offered at measure 1, beat 1 and was still heard here at the time\./,
      );
    });
  });

  describe("where a key was offered looking back on music heard before", () => {
    const offeredLate: Analysis = {
      ...keysByPlace,
      events: keysByPlace.events.map((event, index) =>
        index === 2 || index === 4
          ? {
              ...event,
              revisions: event.revisions.map((revision) => ({
                ...revision,
                span: between(0, 0.5),
              })),
            }
          : event,
      ),
    };
    const traceOfAside = () =>
      lanes(offeredLate, LAST, undefined, new Map())
        .find((lane) => lane.layer === "Key")
        ?.bars.find((bar) => bar.dropped !== undefined);

    it("says it was offered later, looking back on the music of the trace", () => {
      expect(traceOfAside()?.dropped?.reason).toMatch(
        /^Offered at measure 2, beat 1, looking back on this music: the notes heard here fit A minor/,
      );
    });
  });

  describe("where the dropped key has the same tonic as the key heard now", () => {
    const minorDropped: Analysis = {
      ...keysByPlace,
      hypotheses: (keysByPlace.hypotheses ?? []).map((hypothesis) =>
        hypothesis.id === "aside"
          ? { ...hypothesis, label: "C minor", claim: "" }
          : hypothesis,
      ),
    };
    const traceOfMinor = () =>
      lanes(minorDropped, LAST, undefined, new Map())
        .find((lane) => lane.layer === "Key")
        ?.bars.find((bar) => bar.dropped !== undefined);

    it("says the music is now heard in the other mode of that key", () => {
      expect(traceOfMinor()?.dropped?.reason).toContain(
        "This music is now heard in C major, the major mode of C minor.",
      );
    });
  });

  describe("while the key is still offered", () => {
    it("draws no trace", () => {
      expect(droppedBar(3)).toBeUndefined();
    });
  });
});

describe("detailsOf, for a key dropped since it was offered", () => {
  it("names the music it was offered for", () => {
    expect(detailsOf(keysByPlace, LAST, "aside")?.dropped[0]?.place).toBe(
      "Measure 2",
    );
  });

  it("says why it was offered and where it was dropped", () => {
    expect(detailsOf(keysByPlace, LAST, "aside")?.dropped[0]?.reason).toMatch(
      /^Offered at measure 2, beat 1: .* Dropped at measure 3, beat 1\./,
    );
  });

  it("gives nothing dropped for a key still held", () => {
    expect(detailsOf(keysByPlace, LAST, "away")?.dropped).toEqual([]);
  });
});

describe("keyRankFinder", () => {
  const homeEnded: Analysis = {
    ...keysByPlace,
    events: keysByPlace.events.map((event, index) =>
      index === 4
        ? {
            ...event,
            revisions: [...event.revisions, ended("home", between(0, 1))],
          }
        : event,
    ),
  };
  const rankOfHome = (analysis: Analysis) => {
    const belief = beliefIn(analysis, "home", LAST);
    return belief && keyRankFinder(analysis, LAST)(belief);
  };

  it("ranks a key still going on as it stands at the latest note", () => {
    expect(rankOfHome(keysByPlace)).toBe("Close");
  });

  it("ranks a key that has ended as it stands where it stands best", () => {
    expect(rankOfHome(homeEnded)).toBe("MostLikely");
  });

  describe("for the words that say how likely a key is, where it ended after it fell behind", () => {
    const homeEndedBehind: Analysis = {
      ...keysByPlace,
      events: keysByPlace.events.map((event, index) =>
        index === 6
          ? {
              ...event,
              revisions: [
                ...event.revisions,
                {
                  ...ended("home", between(0, 1.5)),
                  standing: "Live" as const,
                },
              ],
            }
          : event,
      ),
    };

    it("ranks its bar as it stands where it stands best", () => {
      const bar = lanes(homeEndedBehind, LAST, undefined, new Map())
        .find((lane) => lane.layer === "Key")
        ?.bars.find(
          (each) =>
            each.dropped === undefined && each.belief.hypothesis.id === "home",
        );
      expect(bar?.rank).toBe("MostLikely");
    });

    it("ranks it in the closer look as it stands where it stands best", () => {
      expect(detailsOf(homeEndedBehind, LAST, "home")?.held?.rank).toBe(
        "MostLikely",
      );
    });
  });
});
