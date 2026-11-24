import { describe, expect, it } from "vitest";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type KeyLayer,
  newKeyLayer,
  steppedKeyLayer,
} from "#state/harmonicAnalysis/engine/layers/keys/keyLayer.ts";
import { KEYS_HELD_AT_ONCE } from "#state/harmonicAnalysis/engine/layers/keys/keyRuns.ts";
import { KEY_MARGIN } from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** Triads in first inversion, so that no segment holds a dominant over its root (see `keyHeldDominants.ts`), with C major's dominant also in root position. */
const I = ["E3", "E4", "G4", "C5"];
const IV = ["A3", "F4", "A4", "C5"];
const V = ["B2", "D4", "G4", "B4"];
const V_OVER_ROOT = ["G2", "D4", "G4", "B4"];
const D = ["F#3", "D4", "F#4", "A4"];
const Gmaj7 = ["G3", "B3", "D4", "F#4"];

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
      [],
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
    it("offers no key before any note sounds", () => {
      const restFirst = layersOf([
        { at: 0, notes: [] },
        ...chords(I, V).map((each) => ({ ...each, at: each.at + 0.5 })),
      ]);
      expect(restFirst[0]?.hypotheses).toEqual([]);
    });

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

    it("offers no more keys at once than those that fall least behind and the key held before", () => {
      const E = ["G#3", "E4", "G#4", "B4"];
      const A = ["C#3", "E4", "A4", "C#5"];
      const Bb = ["D3", "D4", "F4", "Bb4"];
      const Eb = ["G3", "Eb4", "G4", "Bb4"];
      const sequence = layersOf(chords(I, V, E, A, D, V, I, Bb, Eb, Bb, IV, I));
      const held = new Map<string, Hypothesis>();
      const openCounts = sequence.map((layer) => {
        for (const each of layer.hypotheses) held.set(each.id, each);
        return [...held.values()].filter((each) => each.status === "Open")
          .length;
      });
      expect(Math.max(...openCounts)).toBeLessThanOrEqual(
        KEYS_HELD_AT_ONCE + 1,
      );
    });

    it("closes a hypothesis it no longer gives", () => {
      expect(given(3, "key:0:Am")?.status).toBe("Closed");
    });

    it("ends an open hypothesis it closes at the latest event", () => {
      expect(given(4, "key:0:F")?.end).toBe(4);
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

    it("claims the music is in its key", () => {
      expect(given(9, "key:8:D")?.claim).toBe("The music is in D major.");
    });

    it("keeps the cadence that confirmed a key whose run hindsight has moved", () => {
      const observations = observe(stepsOf(toG));
      const first = steppedKeyLayer(
        heardUpTo(observations, 0),
        new Map(),
        newKeyLayer(),
        [],
      );
      const moved = {
        ...(first.hypotheses.find(
          (each) => each.id === "key:0:C",
        ) as Hypothesis),
        id: "key:1:C",
        start: 1,
        confirmedBy: "phrase:0:1",
      };
      const again = steppedKeyLayer(
        heardUpTo(observations, 1),
        new Map([[moved.id, moved]]),
        first.state,
        [],
      );
      expect(
        again.hypotheses.find((each) => each.id === "key:0:C")?.confirmedBy,
      ).toBe("phrase:0:1");
    });
  });

  describe("giving the reason for a key", () => {
    const reasonOf = (event: number, id: string) =>
      given(event, id)?.reasons[0]?.condition;

    it("says the notes fit best a key the best path takes from the start", () => {
      expect(reasonOf(0, "key:0:C")).toBe(
        "The notes heard here fit C major best.",
      );
    });

    it("says the notes fit almost as well a key the best path never takes, naming the key it takes", () => {
      expect(reasonOf(0, "key:0:G")).toBe(
        "The notes heard here fit G major almost as well as C major.",
      );
    });

    it("says nothing of a single chord of another key", () => {
      const heldAt1 = layers
        .slice(0, 2)
        .flatMap((layer) => layer.hypotheses)
        .filter((each) => each.id === "key:0:C")
        .at(-1);
      expect(heldAt1?.reasons[0]?.condition).toBe(
        "The notes heard here fit C major best.",
      );
    });

    it("names the key whose notes lead over a stretch where the best path stays in its key", () => {
      const throughF = layersOf(chords(I, V, I, V, IV, IV, IV, IV, I, V, I));
      expect(
        throughF
          .flatMap((layer) => layer.hypotheses)
          .filter((each) => each.id === "key:0:C")
          .at(-1)?.reasons[0]?.condition,
      ).toBe(
        "The notes here fit F major slightly better, but not by enough to change key, so C major goes on.",
      );
    });

    it("says the music changes into a key the best path enters from another", () => {
      const toGWithoutC = layersOf(
        chords(
          ...Array.from({ length: 6 }, () => [I, V, I, IV]).flat(),
          ...Array.from({ length: 8 }, () => Gmaj7),
        ),
      );
      expect(
        toGWithoutC[26]?.hypotheses.find((each) => each.id === "key:20:G")
          ?.reasons[0]?.condition,
      ).toBe(
        "From here the notes fit G major so much better that the music changes key.",
      );
    });
  });

  describe("resting the opening key on the opening chord", () => {
    const I_OVER_ROOT = ["C3", "E4", "G4", "C5"];
    const IV_OVER_ROOT = ["F3", "F4", "A4", "C5"];
    const groundsOf = (events: readonly TestEvent[]) => {
      const hypothesis = snapshotsOf(events).at(-1)?.hypotheses.get("key:0:C");
      return (hypothesis?.reasons ?? []).flatMap((each) =>
        each.isMet && each.via !== undefined ? [each.via] : [],
      );
    };

    it("rests the key on the tonic triad the piece opens on over its root", () => {
      expect(
        groundsOf(chords(I_OVER_ROOT, IV_OVER_ROOT, V_OVER_ROOT, I, V)),
      ).toEqual(["chord:0:C"]);
    });

    it("rests the key on no chord where the piece opens on another member in the bass", () => {
      expect(groundsOf(chords(I, IV_OVER_ROOT, V_OVER_ROOT, I, V))).toEqual([]);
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

  describe("when the dominant is held after a cadence", () => {
    const preferredAtEnd = (dominant: readonly string[]) => {
      const end = layersOf(
        chords(I, IV, V, I, ...Array.from({ length: 10 }, () => dominant)),
      ).at(-1) as KeyLayer;
      return end.ranking.best.at(-1)?.id;
    };

    it("keeps the key through its dominant held over its root", () => {
      expect(preferredAtEnd(V_OVER_ROOT)).toBe("key:0:C");
    });

    it("moves to the dominant key where the dominant is held over another note", () => {
      expect(preferredAtEnd(V)).toMatch(/:G$/);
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
