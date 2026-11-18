/**
 * The engine on the opening of Clementi's Sonatina, Op. 36 No. 1, checked against the revisions the hand-written analysis shows
 * at the points the brief describes.
 */

import { describe, expect, it } from "vitest";
import { equals } from "#core/equals.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { noReaches } from "#state/harmonicAnalysis/engine/answerReach.ts";
import {
  analyse,
  BUILDERS,
  revised,
} from "#state/harmonicAnalysis/engine/engine.ts";
import {
  changesAt,
  hypothesisAt,
  summaryOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  covers,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { rivalIndexOf } from "#state/harmonicAnalysis/engine/rivalIndex.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

const observations = observe(steps);
const snapshots = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

const at = (measure: number, beat: number, id: string) =>
  hypothesisAt(snapshots, eventAt(measure, beat), id);

const changedAt = (measure: number, beat: number, id: string) =>
  changesAt(snapshots, eventAt(measure, beat), id);

/** The live hypotheses of a kind whose spans include the event, as the whole passage leaves them. */
const liveCovering = (event: number, kind: string) =>
  [...(snapshots.at(-1)?.hypotheses.values() ?? [])]
    .filter((each) => each.kind === kind && covers(each, event))
    .map((each) => each.id);

/** The live hypotheses of a kind whose spans include the event, as heard at that event. */
const liveCoveringAt = (event: number, kind: string) =>
  [...(snapshots[event]?.hypotheses.values() ?? [])]
    .filter((each) => each.kind === kind && covers(each, event))
    .map((each) => each.id);

const M4 = eventAt(4, 1);
const F_SHARP = eventAt(6, 4);
const M8 = eventAt(8, 1);

describe("analyse on the opening of Clementi's Sonatina", () => {
  describe("in measures 1 and 2", () => {
    it("opens C major and A minor from the key signature on the first note", () => {
      expect([changedAt(1, 1, "key:0:C"), changedAt(1, 1, "key:0:Am")]).toEqual(
        [["Opened"], ["Opened"]],
      );
    });

    it("opens a C-major chord reaching back to the downbeat once the E is heard", () => {
      expect(at(1, 2, "chord:0:C")?.start).toBe(0);
    });

    it("opens no A-minor chord beside it, since C and E leave out its root", () => {
      expect(at(1, 2, "chord:0:Am")).toBeUndefined();
    });

    it("hears the C-major chord as I in C major, apart from the key itself", () => {
      expect(at(1, 2, "numeral:chord:0:C:C")?.label).toBe("C: I");
    });

    it("finds that the C-major chord fits better at the G", () => {
      expect(changedAt(1, 3, "chord:0:C")).toEqual(["FitRaised"]);
    });

    it("opens no C-minor chord from the G over the opening C, whose third has been heard as E", () => {
      expect(at(1, 3, `chord:${eventAt(1, 3)}:Cm`)).toBeUndefined();
    });

    it("hears one chord through measures 1 and 2", () => {
      expect(liveCovering(eventAt(2, 4), "Chord")).toEqual(["chord:0-18:C"]);
    });
  });

  describe("in measures 3 and 4", () => {
    it("ends none of the C-major chords heard again in measure 2 where the E of measure 3 begins", () => {
      expect([
        at(3, 1.5, `chord:5-${eventAt(3, 1.5)}:C`),
        at(3, 1.5, `chord:7-${eventAt(3, 1.5)}:C`),
      ]).toEqual([undefined, undefined]);
    });

    it("opens the D in measure 3 as a possible passing tone while it sounds", () => {
      expect(at(3, 2, "melody:15:Passing")?.fit).toBeCloseTo(2 / 3);
    });

    it("confirms the D as a passing tone once the C after it is heard", () => {
      expect(changedAt(3, 2.5, "melody:15:Passing")).toEqual([
        "FitRaised",
        "Resolved",
      ]);
    });

    it("reclassifies the B in measure 3 from a possible passing tone to a neighbor tone", () => {
      expect([
        changedAt(3, 3.5, "melody:17:Passing"),
        changedAt(3, 3.5, "melody:17:Neighbor"),
      ]).toEqual([
        ["Closed", "WentAnotherWay"],
        ["FitRaised", "Resolved"],
      ]);
    });

    it("opens the G-major chord of measure 4 from its root and fifth, taking its third from C major", () => {
      expect([
        at(4, 1, `chord:${M4}:G`)?.status,
        at(4, 1, `chord:${M4}:Gm`),
      ]).toEqual(["Open", undefined]);
    });

    it("hears no half cadence in measure 4 while the melody is still running", () => {
      expect(
        at(4, 3.5, `cadence:numeral:chord:${M4}:G:C:Half`),
      ).toBeUndefined();
    });

    it("hears the half cadence once the melody has rested on G for a beat, from where it came to rest", () => {
      const cadence = at(4, 4, `cadence:numeral:chord:${M4}:G:C:Half`);
      expect([
        changedAt(4, 4, `cadence:numeral:chord:${M4}:G:C:Half`),
        cadence?.start,
      ]).toEqual([["Opened"], eventAt(4, 3)]);
    });

    it("hears the left hand's run from G down to D as one bass line, beginning on its G", () => {
      expect(
        snapshots
          .at(-1)
          ?.rankings.Bass?.best.filter(
            (segment) => segment.from >= M4 && segment.from < eventAt(5, 1),
          )
          .map(
            (segment) => snapshots.at(-1)?.hypotheses.get(segment.id)?.label,
          ),
      ).toEqual(["G2", "G3", "F3", "E3", "D3"]);
    });

    it("considers G major only once the B of measure 4 gives the G-major chord its third", () => {
      expect([
        at(4, 1.5, `key:${M4}:G`),
        changedAt(4, 2, `key:${M4}:G`),
      ]).toEqual([undefined, ["Opened"]]);
    });
  });

  describe("at the F♯ in measure 6", () => {
    it("finds that C major fits worse, while it stays the likeliest key", () => {
      expect(changedAt(6, 4, "key:0:C")).toEqual(["FitLowered"]);
    });

    it("hears the F♯ as part of a chord that leads to V in C major", () => {
      expect(at(6, 4, `numeral:chord:${F_SHARP}:F♯ø7:C`)?.label).toBe(
        "C: viiø⁷/V",
      );
    });

    it("considers G major beginning there", () => {
      expect(at(6, 4, `key:${F_SHARP}:G`)?.status).toBe("Open");
    });
  });

  describe("in measure 7", () => {
    it("opens no B-minor chord from the B over the bass D, whose fifth is no note of C major", () => {
      expect(at(7, 3, `chord:${eventAt(7, 3)}:Bm`)).toBeUndefined();
    });

    it("hears a chord on each beat on the best path: G, A minor over C, G over D, and D", () => {
      expect(
        snapshots
          .at(-1)
          ?.rankings.Chord?.best.filter(
            (segment) =>
              segment.from >= eventAt(7, 1) && segment.from < eventAt(8, 1),
          )
          .map(
            (segment) => snapshots.at(-1)?.hypotheses.get(segment.id)?.label,
          ),
      ).toEqual(["G", "Am/C", "G/D", "D"]);
    });

    it("hears the six-four on beat 3 and the dominant on beat 4 as a cadential six-four", () => {
      const sixFour = `numeral:chord:${eventAt(7, 3)}-${eventAt(7, 4)}:G:G`;
      const cadential = at(8, 1, `embellishing:${sixFour}:Cadential`);
      expect([cadential?.start, cadential?.end, cadential?.fit]).toEqual([
        eventAt(7, 3),
        M8,
        1,
      ]);
    });

    it("opens no major seventh chord on G from the leading tone that resolves into measure 8", () => {
      expect(at(8, 1, `chord:${M8}:Gmaj7`)).toBeUndefined();
    });
  });

  describe("at the cadence in measure 8", () => {
    it("opens a perfect authentic cadence in G major", () => {
      expect(
        at(8, 1, `cadence:numeral:chord:${M8}:G:G:Authentic`)?.pattern.id,
      ).toBe("perfect-authentic-cadence");
    });

    it("hears the cadence on the beat its goal arrives on, however long the goal's chord lasts", () => {
      const cadence = at(8, 4.5, `cadence:numeral:chord:${M8}:G:G:Authentic`);
      expect([cadence?.start, cadence?.end]).toEqual([M8, eventAt(8, 2)]);
    });

    it("hears no half cadence on the dominant of measure 7, where the melody does not come to rest", () => {
      expect(
        at(8, 1, `cadence:numeral:chord:${eventAt(7, 4)}:D:G:Half`),
      ).toBeUndefined();
    });

    it("hears the dominant resolving to the tonic of G major on the best path of chords", () => {
      expect(
        snapshots
          .at(-1)
          ?.rankings.Chord?.best.filter(
            (segment) => segment.from >= eventAt(7, 3),
          )
          .map((segment) => segment.id),
      ).toEqual([
        `chord:${eventAt(7, 3)}-${eventAt(7, 4)}:G`,
        `chord:${eventAt(7, 4)}:D`,
        `chord:${M8}:G`,
      ]);
    });

    it("keeps G major from the F♯ to the end", () => {
      expect(at(8, 1, `key:${F_SHARP}:G`)?.status).toBe("Open");
    });
  });

  describe("weighing a change of key again once a cadence confirms it", () => {
    it("finds G major from measure 4 unlikely within the measure, since the half cadence there is in C major", () => {
      expect(changedAt(4, 2.5, `key:${M4}:G`)).toEqual(["Outranked"]);
    });

    it("keeps G major from the F♯ as a rival of C major through measure 7", () => {
      const likelihoods = [1, 1.5, 2, 2.5, 3, 3.5, 4].map(
        (beat) =>
          snapshots[eventAt(7, beat)]?.likelihoods.get(`key:${F_SHARP}:G`) ?? 0,
      );
      expect(likelihoods.every((each) => each > 0 && each < 1)).toBe(true);
    });

    it("finds G major likelier at the six-four over D and again at the dominant that follows it", () => {
      expect([
        changedAt(7, 3.5, `key:${F_SHARP}:G`),
        changedAt(7, 4, `key:${F_SHARP}:G`),
      ]).toEqual([["Strengthened"], ["Strengthened"]]);
    });

    it("hears G major as the likeliest key once the F♯ returns in the D-major chord, before the cadence", () => {
      expect(
        snapshots[eventAt(7, 4.5)]?.rankings.Key?.best.map((each) => each.id),
      ).toEqual(["key:0:C", `key:${F_SHARP}:G`]);
    });

    it("keeps C major heard on from the F♯ as a rival once the cadence confirms G major", () => {
      const rival = snapshots.at(-1)?.likelihoods.get(`key:${F_SHARP}:C`) ?? 0;
      expect(rival > 0 && rival < 0.5).toBe(true);
    });

    it("takes the change of key and its pivot chord into the span of the cadence that confirms it", () => {
      const change = at(8, 4.5, "modulation:key:0:C:G");
      expect([change?.start, change?.end]).toEqual([
        eventAt(5, 1),
        eventAt(8, 2),
      ]);
    });

    it("confirms G major from the F♯ by the cadence in measure 8", () => {
      const key = at(8, 1, `key:${F_SHARP}:G`);
      expect(key?.kind === "Key" ? key.confirmedBy : undefined).toMatch(
        /^phrase:/,
      );
    });

    it("hears G major from the F♯ as the most likely key at the cadence", () => {
      expect(snapshots[M8]?.rankings.Key?.best.map((each) => each.id)).toEqual([
        "key:0:C",
        `key:${F_SHARP}:G`,
      ]);
    });

    it("finds the numeral of a chord in G major likelier with its key", () => {
      const change = snapshots[eventAt(7, 4.5)]?.changes.find(
        (each) =>
          each.hypothesisId === "numeral:chord:41-43:G:G" &&
          each.kind === "Strengthened",
      );
      expect(change?.reasons[0]?.via).toBe(`key:${F_SHARP}:G`);
    });

    it("leaves G major from measure 4 unlikely at the cadence, since the antecedent it begins in is settled", () => {
      expect(at(8, 1, `key:${M4}:G`)?.status).toBe("Unlikely");
    });
  });

  describe("weighing keys by place", () => {
    const ranking = snapshots[eventAt(7, 4.5)]?.rankings.Key;
    const runsOf = (id: string) => ranking?.shortfallsByPlace?.get(id);

    it("finds C major behind by nothing where the best path takes it, and behind after G major takes over at the F♯", () => {
      expect(
        runsOf("key:0:C")?.map((each) => [each.from, each.shortfall]),
      ).toEqual([
        [0, 0],
        [F_SHARP, 2.25],
      ]);
    });

    it("gives each key its single shortfall as the least of its shortfalls by place, at every event", () => {
      const differing = snapshots.flatMap((snapshot, eventIndex) => {
        const key = snapshot.rankings.Key;
        const singles = [
          ...(key?.best ?? []).map(({ id }) => [id, 0] as const),
          ...(key?.alternatives ?? []).map(
            ({ id, shortfall }) => [id, shortfall] as const,
          ),
        ];
        return singles.flatMap(([id, single]) => {
          const runs = key?.shortfallsByPlace?.get(id) ?? [];
          const least = Math.min(...runs.map((each) => each.shortfall));
          return Math.abs(least - single) > 1e-9 ? [[eventIndex, id]] : [];
        });
      });
      expect(differing).toEqual([]);
    });
  });

  describe("finding hypotheses unlikely that rivals account for much better", () => {
    it("finds A minor less likely where it falls from nearly as likely to less likely before that, and records no change while it stays less likely", () => {
      expect(
        [1, 2, 3].map((event) => changesAt(snapshots, event, "key:0:Am")),
      ).toEqual([["Weakened"], [], []]);
    });

    it("finds A minor unlikely once the G of measure 1 is heard again, natural", () => {
      expect(changedAt(1, 4, "key:0:Am")).toEqual(["Outranked"]);
    });

    it("opens F major, with the C-major chord as its dominant, only once that chord is heard in full", () => {
      expect([at(1, 2.5, "key:0:F"), changedAt(1, 3, "key:0:F")]).toEqual([
        undefined,
        ["Opened"],
      ]);
    });

    it("finds F major far less likely than C major from the first, since the passage begins on the C-major chord", () => {
      expect(snapshots[eventAt(1, 3)]?.likelihoods.get("key:0:F")).toBeLessThan(
        0.4,
      );
    });

    it("finds F major unlikely once measure 2 begins on the C-major chord again", () => {
      expect(changedAt(2, 1, "key:0:F")).toEqual(["Outranked"]);
    });

    it("finds one C-major chord through measure 6 unlikely partway through the G-major chord of measure 4", () => {
      expect(changedAt(4, 2.5, "chord:0:C")).toEqual(["Outranked"]);
    });

    it("hears a single key through measures 1 to 3", () => {
      expect(liveCovering(eventAt(3, 4.5), "Key")).toEqual(["key:0:C"]);
    });

    it("hears measure 4 as a single G-major chord on the best path", () => {
      expect(
        snapshots
          .at(-1)
          ?.rankings.Chord?.best.filter(
            (segment) => segment.from <= M4 && M4 < segment.to,
          )
          .map((segment) => segment.id),
      ).toEqual(["chord:18:G"]);
    });

    it("finds the phrase to the downbeat of measure 5 no likelier or less likely through measure 5, where no cadence is heard", () => {
      const likelihoods = [27, 28, 29, 30].map((event) =>
        snapshots[event]?.likelihoods.get("phrase:0:26"),
      );
      expect(new Set(likelihoods).size).toBe(1);
    });

    it("finds that phrase unlikely once measure 5 is heard to begin as measure 1 did", () => {
      expect(changedAt(6, 1, "phrase:0:26")).toEqual(["Outranked"]);
    });

    it("sets the authentic cadence on the downbeat of measure 5 aside with it", () => {
      expect(at(6, 1, "cadence:numeral:chord:26:C:C:Authentic")?.status).toBe(
        "Unlikely",
      );
    });

    it("hears a phrase under way from measure 5 on the best path until its cadence", () => {
      expect(
        snapshots[eventAt(7, 3)]?.rankings.Phrase?.best.map((each) => each.id),
      ).toEqual(["phrase:0:18", "phrase-begun:26"]);
    });

    it("opens no cadence in measure 1, before the passage is long enough to hold a phrase", () => {
      expect(liveCoveringAt(eventAt(1, 4), "Cadence")).toEqual([]);
    });

    it("opens no cadence on the six-four chord of measure 7", () => {
      expect(
        liveCoveringAt(eventAt(7, 3.5), "Cadence").filter((id) =>
          id.includes(`chord:${eventAt(7, 3)}`),
        ),
      ).toEqual([]);
    });

    it("keeps only the half cadence of measure 4 and the cadences of measure 8 at the end", () => {
      expect(
        [...(snapshots.at(-1)?.hypotheses.values() ?? [])]
          .filter((each) => each.kind === "Cadence" && isLive(each))
          .map((each) => each.label),
      ).toEqual([
        "Half cadence in C major",
        "Perfect authentic cadence in G major",
      ]);
    });

    it("finds it no likelier or less likely through measure 8, after the last cadence", () => {
      const likelihoods = [46, 47, 48, 49, 50, 51, 52].map((event) =>
        snapshots[event]?.likelihoods.get("phrase:0:26"),
      );
      expect(new Set(likelihoods).size).toBe(1);
    });

    it("hears the antecedent and consequent of the period on the best path, rather than one eight-measure phrase", () => {
      expect(
        snapshots.at(-1)?.rankings.Phrase?.best.map((each) => each.id),
      ).toEqual(["phrase:0:18", "phrase:26:45"]);
    });

    it("finds one eight-measure phrase unlikely, since measure 5 begins again as measure 1 began", () => {
      expect(snapshots.at(-1)?.hypotheses.get("phrase:0:45")?.status).toBe(
        "Unlikely",
      );
    });

    it("hears the passage as a parallel period of two four-measure phrases", () => {
      expect(
        at(8, 1, "parallel-period:phrase-pair:phrase:0:18>phrase:26:45")
          ?.status,
      ).toBe("Open");
    });
  });

  describe("telling which readings cannot hold together", () => {
    const rivals = rivalIndexOf(
      snapshots.map((each) => each.hypotheses),
      new Set(snapshots.flatMap((each) => [...each.hypotheses.keys()])),
    );

    it("counts the phrase ending in measure 4 among the rivals of the authentic cadence on the downbeat of measure 5", () => {
      expect(rivals.get("cadence:numeral:chord:26:C:C:Authentic")).toContain(
        "phrase:0:18",
      );
    });

    it("counts no phrase among the rivals of the half cadence that ends the first phrase on the best path", () => {
      expect(
        rivals
          .get(`cadence:numeral:chord:${M4}:G:C:Half`)
          ?.filter((id) => id === "phrase:0:18" || id === "phrase:26:45"),
      ).toEqual([]);
    });

    it("counts neither chord of the cadential six-four in measure 7 among its rivals", () => {
      const sixFour = `numeral:chord:${eventAt(7, 3)}-${eventAt(7, 4)}:G:G`;
      expect(
        rivals
          .get(`embellishing:${sixFour}:Cadential`)
          ?.filter((id) =>
            [sixFour, `numeral:chord:${eventAt(7, 4)}:D:G`].includes(id),
          ),
      ).toEqual([]);
    });
  });

  it("does not read ahead: cutting the passage short leaves every earlier snapshot as it was", () => {
    const changed = snapshots.flatMap((snapshot, cut) =>
      summaryOf(analyse(observe(steps.slice(0, cut + 1))).at(-1)) ===
      summaryOf(snapshot)
        ? []
        : [cut],
    );
    expect(changed).toEqual([]);
  }, 60_000);

  it("works from what changed: building every layer again from all it rests on gives the same hypotheses at every event", () => {
    const differing = snapshots.flatMap((snapshot, eventIndex) => {
      const before = snapshots[eventIndex - 1];
      const hypotheses = before?.hypotheses ?? new Map<string, Hypothesis>();
      const everything = new Map(
        [...hypotheses].map(([id, each]) => [id, each]),
      );
      const bestKeyIds = new Set(
        (before?.rankings.Key?.best ?? []).map((each) => each.id),
      );
      const rebuilt = revised(
        heardUpTo(observations, eventIndex),
        hypotheses,
        before?.rankings.Key?.best.at(-1)?.id,
        {
          unseen: new Map(BUILDERS.map((name) => [name, everything])),
          bestKeyIds,
          bestPhraseIds: new Set(
            (before?.rankings.Phrase?.best ?? []).map((each) => each.id),
          ),
          rankingStarts: {},
          keyRanking: undefined,
          reaches: noReaches(),
          voices: undefined,
        },
      );
      return equals(new Map(rebuilt.hypotheses), new Map(snapshot.hypotheses))
        ? []
        : [eventIndex];
    });
    expect(differing).toEqual([]);
  });
});
