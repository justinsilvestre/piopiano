/**
 * The engine on the opening of Clementi's Sonatina, Op. 36 No. 1, the passage it was first tuned on.
 * The tests are sorted by what their hearing rests on, so that a failing test's name tells how to weigh it.
 */

import { describe, expect, it } from "vitest";
import { equals } from "#core/equals.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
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
import { noReaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import {
  covers,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadenceLabels,
  phraseLabelOf,
} from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import { newKeyLayer } from "#state/harmonicAnalysis/engine/layers/keys/keyLayer.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { rivalIndexOf } from "#state/harmonicAnalysis/engine/ranking/rivalIndex.ts";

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

const rivals = rivalIndexOf(
  snapshots.map((each) => each.hypotheses),
  new Set(snapshots.flatMap((each) => [...each.hypotheses.keys()])),
);

const M4 = eventAt(4, 1);
const F_SHARP = eventAt(6, 4);
const M8 = eventAt(8, 1);

describe("analyse on the opening of Clementi's Sonatina", () => {
  /** Hearings that follow from a textbook rule about this place. Each test cites the source and page, and stays a hard test. */
  describe("from a source", () => {
    describe("in measures 1 and 2", () => {
      // Kostka, Payne & Almén, p. 54: a triad built on the first degree of a major key is I.
      it("hears the C-major chord as I in C major, apart from the key itself", () => {
        expect(at(1, 2, "numeral:chord:0:C:C")?.label).toBe("C: I");
      });

      // Kostka, Payne & Almén, p. 147: a cadence of any type is a goal of a longer passage, usually at least a few measures.
      it("opens no cadence in measure 1, before the passage is long enough to hold a phrase", () => {
        expect(liveCoveringAt(eventAt(1, 4), "Cadence")).toEqual([]);
      });
    });

    describe("in measures 3 and 4", () => {
      // Kostka, Payne & Almén, pp. 186–187: a passing tone is reached by step and left by step in the same direction, usually filling a third.
      it("confirms the D as a passing tone once the C after it is heard", () => {
        expect(changedAt(3, 2.5, "melody:15:Passing")).toEqual([
          "FitRaised",
          "Resolved",
        ]);
      });

      // Kostka, Payne & Almén, p. 186: a neighboring tone is reached by step and left by step in the opposite direction, so the B between two Cs is no passing tone.
      it("reclassifies the B in measure 3 from a possible passing tone to a neighbor tone", () => {
        expect([
          changedAt(3, 3.5, "melody:17:Passing"),
          changedAt(3, 3.5, "melody:17:Neighbor"),
        ]).toEqual([
          ["Closed", "WentAnotherWay"],
          ["FitRaised", "Resolved"],
        ]);
      });

      // Caplin, Cadence, p. 47: a half cadence is placed where the dominant first arrives; p. 103: in a 4 + 4 theme, a dominant on the downbeat of measure 4 is heard as the goal of a half cadence.
      it("hears the half cadence of measure 4 from where V arrives on the downbeat of the phrase's fourth measure (Caplin, Cadence, pp. 47, 103)", () => {
        expect(at(4, 1, `cadence:numeral:chord:${M4}:G:C:Half`)?.start).toBe(
          M4,
        );
      });

      // Caplin, Cadence, p. 47: the music that prolongs a half cadence's dominant after its arrival follows the cadence rather than replacing it.
      it("offers the half cadence of measure 4 once the melody has rested on G for a beat", () => {
        const cadence = at(4, 4, `cadence:numeral:chord:${M4}:G:C:Half`);
        expect(cadence !== undefined && isLive(cadence)).toBe(true);
      });
    });

    describe("at the F♯ in measure 6", () => {
      // Kostka, Payne & Almén, p. 273: a major triad can be tonicized by its half-diminished leading-tone seventh, so F♯–A–C–E in C major is viiø⁷/V.
      it("hears the F♯ as part of a chord that leads to V in C major", () => {
        expect(at(6, 4, `numeral:chord:${F_SHARP}:F♯ø7:C`)?.label).toBe(
          "C: viiø⁷/V",
        );
      });
    });

    describe("in measure 7", () => {
      // Kostka, Payne & Almén, p. 135: between ii⁶ and V, a I⁶₄ on the stronger beat delays a root-position V; the two chords together act as the dominant.
      it("hears the six-four on beat 3 and the dominant on beat 4 as a cadential six-four", () => {
        const cadential = at(
          8,
          1,
          `embellishing:six-four:${eventAt(7, 3)}:G:Cadential`,
        );
        expect([cadential?.start, cadential?.end, cadential?.fit]).toEqual([
          eventAt(7, 3),
          M8,
          1,
        ]);
      });

      // Kostka, Payne & Almén, p. 135: the cadential I⁶₄ is no tonic triad; Caplin, Cadence, p. 31: a cadence needs a root-position dominant.
      it("opens no cadence on the six-four chord of measure 7", () => {
        expect(
          liveCoveringAt(eventAt(7, 3.5), "Cadence").filter((id) =>
            id.includes(`chord:${eventAt(7, 3)}`),
          ),
        ).toEqual([]);
      });

      // Kostka, Payne & Almén, p. 135: the cadential six-four is the I⁶₄ and the V it delays, taken together.
      it("counts neither chord of the cadential six-four in measure 7 among its rivals", () => {
        const sixFour = `numeral:chord:${eventAt(7, 3)}-${eventAt(7, 4)}:G:G`;
        expect(
          rivals
            .get(`embellishing:six-four:${eventAt(7, 3)}:G:Cadential`)
            ?.filter((id) =>
              [sixFour, `numeral:chord:${eventAt(7, 4)}:D:G`].includes(id),
            ),
        ).toEqual([]);
      });
    });

    describe("at the cadence in measure 8", () => {
      // Kostka, Payne & Almén, p. 145: a perfect authentic cadence is V–I with both chords in root position and 1̂ in the melody over the I.
      it("opens a perfect authentic cadence in G major", () => {
        expect(
          at(8, 1, `cadence:numeral:chord:${M8}:G:G:Authentic`)?.pattern.id,
        ).toBe("perfect-authentic-cadence");
      });

      // Caplin, Cadence, p. 31: the cadential arrival is the point in time where the final harmony first appears.
      it("hears the cadence on the beat its goal arrives on, however long the goal's chord lasts", () => {
        const cadence = at(8, 4.5, `cadence:numeral:chord:${M8}:G:G:Authentic`);
        expect([cadence?.start, cadence?.end]).toEqual([M8, eventAt(8, 2)]);
      });

      // Caplin, Cadence, pp. 103–104: a half cadence's dominant ends its group; in the consequent of a 4 + 4 period, the dominant at the end of measure 7 is the penultimate harmony of the authentic cadence on the downbeat of measure 8.
      it("hears no half cadence on the dominant of measure 7, where the melody does not come to rest", () => {
        expect(
          at(8, 1, `cadence:numeral:chord:${eventAt(7, 4)}:D:G:Half`),
        ).toBeUndefined();
      });

      // Kostka, Payne & Almén, pp. 298–299: whether a cadential I⁶₄–V or a V/V in a new key makes a modulation or only tonicizes it is up to the listener, with no right or wrong; heard as tonicized, the G-major chord of measure 8 is V in C major.
      it("offers a half cadence in C major on the same goal, for a listener who hears G major only tonicized", () => {
        expect(
          at(8, 1, `cadence:numeral:chord:${M8}:G:C:Half`)?.pattern.id,
        ).toBe("half-cadence");
      });

      // Kostka, Payne & Almén, p. 135: the cadential I⁶₄ resolves to a root-position V; p. 145: V goes on to I at the cadence.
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
    });

    describe("in the period's two phrases", () => {
      // Caplin, Cadence, p. 103: in a 4 + 4 theme, a dominant on the downbeat of measure 4 is the goal of a half cadence rather than the penultimate harmony of an authentic cadence, and the tonic after it begins the next group.
      it("ranks the phrase to the downbeat of measure 5 behind the phrase to the half cadence of measure 4, though the next phrase may begin on its goal", () => {
        expect(snapshots.at(-1)?.likelihoods.get("phrase:0:26")).toBeLessThan(
          1,
        );
      });

      // Caplin, Cadence, p. 103: the dominant of measure 4 is the goal of a half cadence, not the penultimate harmony of an authentic cadence on the downbeat of measure 5.
      it("ranks the authentic cadence on the downbeat of measure 5 behind with that phrase", () => {
        expect(
          snapshots
            .at(-1)
            ?.likelihoods.get("cadence:numeral:chord:26:C:C:Authentic"),
        ).toBeLessThan(1);
      });

      // Caplin, Cadence, p. 103: the tonic after a half cadence begins the next group.
      it("hears a phrase under way from measure 5 on the best path until its cadence", () => {
        expect(
          snapshots[eventAt(7, 3)]?.rankings.Phrase?.best.map(
            (each) => each.id,
          ),
        ).toEqual(["phrase:0:18", "phrase-begun:26"]);
      });

      // Kostka, Payne & Almén, p. 150: a phrase ends with a cadence; pp. 154–155: two phrases whose second ends with the stronger cadence form a period, a parallel one when they begin alike. Caplin, Cadence, pp. 103–104: in a 4 + 4 period the cadences fall in measures 4 and 8.
      it("hears the antecedent and consequent of the period on the best path, rather than one eight-measure phrase", () => {
        expect(
          snapshots.at(-1)?.rankings.Phrase?.best.map((each) => each.id),
        ).toEqual(["phrase:0:18", "phrase:26:45"]);
      });

      // Kostka, Payne & Almén, p. 150: a phrase ends with a cadence, and the half cadence of measure 4 ends one; p. 155: in a parallel period the second phrase begins as the first did.
      it("finds one eight-measure phrase unlikely, since measure 5 begins again as measure 1 began", () => {
        expect(snapshots.at(-1)?.hypotheses.get("phrase:0:45")?.status).toBe(
          "Unlikely",
        );
      });

      // Kostka, Payne & Almén, pp. 154–155: a period is two phrases heard as a pair.
      it("hears the passage as a pair of two four-measure phrases", () => {
        expect(at(8, 1, "phrase-pair:phrase:0:18>phrase:26:45")?.status).toBe(
          "Open",
        );
      });

      // Caplin, Cadence, p. 103: the dominant of measure 4 is heard either as the goal of a half cadence or as the penultimate harmony of an authentic cadence, not as both.
      it("counts the phrase ending in measure 4 among the rivals of the authentic cadence on the downbeat of measure 5", () => {
        expect(rivals.get("cadence:numeral:chord:26:C:C:Authentic")).toContain(
          "phrase:0:18",
        );
      });

      // Caplin, Cadence, p. 103: a half cadence ends its group, and the tonic after it begins the next.
      it("counts no phrase among the rivals of the half cadence that ends the first phrase on the best path", () => {
        expect(
          rivals
            .get(`cadence:numeral:chord:${M4}:G:C:Half`)
            ?.filter((id) => id === "phrase:0:18" || id === "phrase:26:45"),
        ).toEqual([]);
      });
    });
  });

  /**
   * Hearings reviewed by ear in this project, with no source found for them.
   * A test that a reading is offered stays hard. A test that a reading is preferred, or that another is absent, gives way to a change backed by a source that speaks to this place.
   */
  describe("reviewed by ear", () => {
    describe("in measures 1 and 2", () => {
      it("opens C major and A minor from the key signature on the first note", () => {
        expect([
          changedAt(1, 1, "key:0:C"),
          changedAt(1, 1, "key:0:Am"),
        ]).toEqual([["Opened"], ["Opened"]]);
      });

      it("opens a C-major chord reaching back to the downbeat once the E is heard", () => {
        expect(at(1, 2, "chord:0:C")?.start).toBe(0);
      });

      it("opens no A-minor chord beside it, since C and E leave out its root", () => {
        expect(at(1, 2, "chord:0:Am")).toBeUndefined();
      });

      it("opens no C-minor chord from the G over the opening C, whose third has been heard as E", () => {
        expect(at(1, 3, `chord:${eventAt(1, 3)}:Cm`)).toBeUndefined();
      });

      it("hears one chord through measures 1 and 2", () => {
        expect(liveCovering(eventAt(2, 4), "Chord")).toEqual(["chord:0-18:C"]);
      });
    });

    describe("in measures 3 and 4", () => {
      it("hears C major on the best path through measures 1 to 3", () => {
        expect(
          snapshots[eventAt(3, 4.5)]?.rankings.Key?.best.map((each) => each.id),
        ).toEqual(["key:0:C"]);
      });

      it("ends none of the C-major chords heard again in measure 2 where the E of measure 3 begins", () => {
        expect([
          at(3, 1.5, `chord:5-${eventAt(3, 1.5)}:C`),
          at(3, 1.5, `chord:7-${eventAt(3, 1.5)}:C`),
        ]).toEqual([undefined, undefined]);
      });

      it("opens the G-major chord of measure 4 from its root and fifth, taking its third from C major", () => {
        expect([
          at(4, 1, `chord:${M4}:G`)?.status,
          at(4, 1, `chord:${M4}:Gm`),
        ]).toEqual(["Open", undefined]);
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

      it("opens no major seventh chord on G from the leading tone that resolves into measure 8", () => {
        expect(at(8, 1, `chord:${M8}:Gmaj7`)).toBeUndefined();
      });
    });

    describe("weighing G major against C major", () => {
      it("keeps C major the likeliest key at the cadence, since two measures of G major do not pay for a change of key", () => {
        const best = snapshots[M8]?.rankings.Key?.best.at(-1)?.id ?? "";
        expect(snapshots[M8]?.hypotheses.get(best)?.label).toBe("C major");
      });

      it("offers G major beside C major at the cadence", () => {
        expect(
          snapshots[M8]?.rankings.Key?.alternatives.map(
            (each) => snapshots[M8]?.hypotheses.get(each.id)?.label,
          ),
        ).toContain("G major");
      });
    });

    describe("in the cadences and phrases", () => {
      it("labels as ending a likely phrase or cadenced group the cadences of measure 4, in C major and in the G major offered beside it, the authentic cadence ranked behind on the downbeat of measure 5, and the cadence of measure 8 at the end", () => {
        expect(
          [...(snapshots.at(-1)?.hypotheses.values() ?? [])]
            .filter(
              (each) =>
                each.kind === "Cadence" &&
                isLive(each) &&
                phraseLabelOf(each) !== undefined &&
                phraseLabelOf(each)?.condition !== cadenceLabels.unended,
            )
            .map((each) => each.label),
        ).toEqual(
          expect.arrayContaining([
            "Plagal cadence in G major",
            "Half cadence in C major",
            "Perfect authentic cadence in C major",
            "Perfect authentic cadence in G major",
          ]),
        );
      });

      it("hears no period, since no change of key joins the half cadence in C major to the authentic cadence in G major", () => {
        expect(
          at(8, 1, "period:phrase-pair:phrase:0:18>phrase:26:45"),
        ).toBeUndefined();
      });
    });
  });

  describe("in the engine's workings", () => {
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

    it("does not read ahead: cutting the passage short leaves every earlier snapshot as it was", () => {
      const changed = snapshots.flatMap((snapshot, cut) =>
        summaryOf(analyse(observe(steps.slice(0, cut + 1)))[cut]) ===
        summaryOf(snapshot)
          ? []
          : [cut],
      );
      expect(changed).toEqual([]);
    }, 60_000);

    it("works from what changed: building every layer again from all it rests on gives the same hypotheses at every event", () => {
      // The key layer reads the chord path as it stood when each segment was complete, so it carries its own state from event to event.
      let keyLayer = newKeyLayer();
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
            bestGroupIds: new Set(
              (before?.rankings.CadencedGroup?.best ?? []).map(
                (each) => each.id,
              ),
            ),
            rankingStarts: {},
            keyLayer,
            keyRanking: undefined,
            chordPath: before?.rankings.Chord?.best ?? [],
            reaches: noReaches(),
            offersBehind: undefined,
          },
        );
        keyLayer = rebuilt.memory.keyLayer;
        return equals(new Map(rebuilt.hypotheses), new Map(snapshot.hypotheses))
          ? []
          : [eventIndex];
      });
      expect(differing).toEqual([]);
    });
  });
});
