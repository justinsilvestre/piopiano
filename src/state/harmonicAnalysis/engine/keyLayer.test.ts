import { describe, expect, it } from "vitest";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type KeyLayer,
  newKeyLayer,
  steppedKeyLayer,
} from "#state/harmonicAnalysis/engine/keyLayer.ts";
import { KEY_MARGIN } from "#state/harmonicAnalysis/engine/keyRuns.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const D = ["D3", "D4", "F#4", "A4"];

/** Half-note chords, each a segment of its own: a cadence in C major twice, then G major with its F♯. */
const toG = chords(I, IV, V, I, I, IV, V, I, V, D, V, I, D, V, D, V, D, V);

/** The key layer at each event, stepped as the engine steps it, with the key hypotheses held before each event. */
function layersOf(events: readonly TestEvent[]): readonly KeyLayer[] {
  const observations = observe(stepsOf(events));
  const held = new Map<string, Hypothesis>();
  let state = newKeyLayer();
  return observations.events.map((_, event) => {
    const layer = steppedKeyLayer(
      heardUpTo(observations, event),
      new Map(held),
      state,
    );
    for (const each of layer.hypotheses) held.set(each.id, each);
    state = layer.state;
    return layer;
  });
}

const layers = layersOf(toG);
const given = (event: number, id: string) =>
  layers[event]?.hypotheses.find((each) => each.id === id);
const last = layers.at(-1) as KeyLayer;

describe("steppedKeyLayer", () => {
  describe("giving key hypotheses", () => {
    it("names a hypothesis by the first event of its run and its key", () => {
      expect(given(9, "key:8:D")?.label).toBe("D major");
    });

    it("leaves a hypothesis open while its run reaches the latest segment", () => {
      expect(given(9, "key:8:D")?.status).toBe("Open");
    });

    it("ends a hypothesis where its run ends", () => {
      expect([given(16, "key:0:C")?.status, given(16, "key:0:C")?.end]).toEqual(
        ["Ended", 12],
      );
    });

    it("closes a hypothesis it no longer gives", () => {
      expect(given(10, "key:9:A")?.status).toBe("Closed");
    });

    it("opens the same hypothesis again when its run comes back", () => {
      expect([
        given(11, "key:8:D")?.status,
        given(12, "key:8:D")?.status,
      ]).toEqual(["Closed", "Open"]);
    });

    it("gives nothing where every hypothesis says what the one held says", () => {
      expect(layers[14]?.hypotheses).toEqual([]);
    });

    it("says that the notes heard fit the key", () => {
      expect(given(9, "key:8:D")?.claim).toBe("The music is in D major.");
    });

    it("keeps the cadence that confirmed a key whose run hindsight has moved", () => {
      const observations = observe(stepsOf(toG));
      const first = steppedKeyLayer(
        heardUpTo(observations, 0),
        new Map(),
        newKeyLayer(),
      );
      const moved = {
        ...(first.hypotheses.find(
          (each) => each.id === "key:0:G",
        ) as Hypothesis),
        id: "key:1:G",
        start: 1,
        confirmedBy: "phrase:0:1",
      };
      const again = steppedKeyLayer(
        heardUpTo(observations, 1),
        new Map([[moved.id, moved]]),
        first.state,
      );
      expect(
        again.hypotheses.find((each) => each.id === "key:0:G")?.confirmedBy,
      ).toBe("phrase:0:1");
    });
  });

  describe("ranking the keys", () => {
    it("takes the key hypotheses of the best labelling as its best path", () => {
      expect(last.ranking.best).toEqual([{ id: "key:0:G", from: 0, to: 18 }]);
    });

    it("gives a key off the best path its least shortfall", () => {
      expect(
        last.ranking.alternatives.find((each) => each.id === "key:0:C")
          ?.shortfall,
      ).toBeCloseTo(0.6);
    });

    it("gives a key off the best path a detour through it", () => {
      const detour = last.ranking.alternatives.find(
        (each) => each.id === "key:8:D",
      )?.detour;
      expect(
        detour === undefined
          ? []
          : pathWithDetour(last.ranking.best, detour).map((each) => each.id),
      ).toEqual(["key:0:C", "key:8:D"]);
    });

    it("keeps every shortfall by place within the margin", () => {
      const shortfalls = [
        ...(last.ranking.shortfallsByPlace?.values() ?? []),
      ].flatMap((runs) => runs.map((each) => each.shortfall));
      expect(Math.max(...shortfalls)).toBeLessThanOrEqual(KEY_MARGIN);
    });

    it("joins neighbouring events of equal shortfall", () => {
      expect(last.ranking.shortfallsByPlace?.get("key:0:G")).toEqual([
        { from: 0, to: 18, shortfall: 0 },
      ]);
    });

    it("gives the shortfall of a key at an event", () => {
      expect(
        last.shortfallAt(
          { tonic: { letter: "C", alter: 0 }, mode: "Major" },
          0,
        ),
      ).toBeCloseTo(0.6);
    });
  });

  describe("once the window has passed a run", () => {
    const cadence = [I, IV, V, I];
    const inG = [V, D, V, I];
    const long = layersOf(
      chords(
        ...Array.from({ length: 10 }, () => cadence).flat(),
        ...Array.from({ length: 10 }, () => inG).flat(),
      ),
    );
    const end = long.at(-1) as KeyLayer;

    it("gives no hypothesis whose run ended before the window", () => {
      expect(
        end.hypotheses.filter(
          (each) => each.end !== undefined && each.end <= end.windowStart,
        ),
      ).toEqual([]);
    });

    it("keeps the best path before the window", () => {
      expect(end.ranking.best[0]?.id).toBe("key:0:C");
    });

    it("keeps the shortfalls by place of a run that ended before the window", () => {
      expect(end.ranking.shortfallsByPlace?.get("key:0:C")?.[0]).toEqual({
        from: 0,
        to: expect.any(Number),
        shortfall: 0,
      });
    });
  });
});
