import { describe, expect, it } from "vitest";
import {
  type Harmony,
  harmoniesOf,
  isReachPassed,
  noReaches,
  type Reaches,
  reachesAfter,
  reachOf,
} from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const C = chord("C");
const F = chord("F");
const G = chord("G");

/** C over events 0–2, G over 2–4 as two chords, nothing heard as a chord over 4–5, and F from 5. */
function harmoniesWithGap(): readonly Harmony[] {
  const hypotheses = new Map<string, Hypothesis>([
    ["c", { ...chordForTest("c", [0, 2]), chord: C }],
    ["g1", { ...chordForTest("g1", [2, 3]), chord: G }],
    ["g2", { ...chordForTest("g2", [3, 4]), chord: G }],
    ["f", { ...chordForTest("f", [5, undefined]), chord: F }],
  ]);
  return harmoniesOf(
    [
      { id: "c", from: 0, to: 2 },
      { id: "g1", from: 2, to: 3 },
      { id: "g2", from: 3, to: 4 },
      { id: "f", from: 5, to: 7 },
    ],
    hypotheses,
  );
}

describe("harmoniesOf", () => {
  it("joins the chords of the best path that repeat one chord, and lets a stretch with no chord continue the harmony before it", () => {
    expect(harmoniesWithGap()[1]).toEqual({ chord: G, from: 2, to: 5 });
  });

  it("leaves the last harmony heard without an end", () => {
    expect(harmoniesWithGap()[2]).toEqual({ chord: F, from: 5, to: undefined });
  });
});

/** Eight events, two a measure, each one note of an ascending line. */
const twoAMeasure: readonly TestEvent[] = Array.from(
  { length: 8 },
  (_, index) => ({
    at: index / 2,
    notes: [{ name: ["C4", "E4", "G4", "C5"][index % 4] ?? "C4", length: 0.5 }],
  }),
);
const observations = observe(stepsOf(twoAMeasure));
const noteAt = (event: number) =>
  observations.notes.find((note) => note.eventIndex === event);

/** Harmonies that change at every event up to the given one, and then stay. */
function changingEveryEvent(upTo: number): readonly Harmony[] {
  return Array.from({ length: upTo + 1 }, (_, index) => ({
    chord: index % 2 === 0 ? C : G,
    from: index,
    to: index === upTo ? undefined : index + 1,
  }));
}

describe("isReachPassed", () => {
  describe("for a note in measure 1", () => {
    const note = noteAt(0);

    it("is not passed while the measure after the note's is heard, though the harmony after its own has given way", () => {
      expect(
        note &&
          isReachPassed(
            heardUpTo(observations, 3),
            changingEveryEvent(3),
            note,
          ),
      ).toBe(false);
    });

    it("is passed once the measure after that begins and the harmony after the note's own has given way", () => {
      expect(
        note &&
          isReachPassed(
            heardUpTo(observations, 4),
            changingEveryEvent(4),
            note,
          ),
      ).toBe(true);
    });

    it("is not passed while the harmony after the note's own is still heard, though two measures have passed", () => {
      const harmonies: readonly Harmony[] = [
        { chord: C, from: 0, to: 1 },
        { chord: G, from: 1, to: undefined },
      ];
      expect(
        note && isReachPassed(heardUpTo(observations, 6), harmonies, note),
      ).toBe(false);
    });
  });
});

/** The reaches kept event by event over the eight events, with the harmony changing at each. */
function reachesUpTo(last: number): Reaches {
  let reaches = noReaches();
  for (let event = 0; event <= last; event++)
    reaches = reachesAfter(
      reaches,
      heardUpTo(observations, event),
      changingEveryEvent(event),
    );
  return reaches;
}

describe("reachOf", () => {
  const first = noteAt(0)?.id ?? -1;

  it("is open while the note's reach has not passed", () => {
    expect(reachOf(reachesUpTo(3), first)).toEqual({ end: undefined });
  });

  it("ends at the event after the one at which the reach was heard to pass", () => {
    expect(reachOf(reachesUpTo(4), first)).toEqual({ end: 5 });
  });

  it("keeps the end it was given, whatever harmonies are heard later", () => {
    const later = reachesAfter(reachesUpTo(4), heardUpTo(observations, 5), [
      { chord: C, from: 0, to: undefined },
    ]);
    expect(reachOf(later, first)).toEqual({ end: 5 });
  });

  it("does not show an end given after the event the reaches were kept for", () => {
    const earlier = reachesUpTo(3);
    reachesAfter(earlier, heardUpTo(observations, 4), changingEveryEvent(4));
    expect(reachOf(earlier, first)).toEqual({ end: undefined });
  });

  it("gives the same end when worked out again from earlier reaches", () => {
    const earlier = reachesUpTo(2);
    reachesAfter(earlier, heardUpTo(observations, 3), changingEveryEvent(3));
    const again = reachesAfter(
      reachesAfter(earlier, heardUpTo(observations, 3), [
        { chord: C, from: 0, to: undefined },
      ]),
      heardUpTo(observations, 4),
      changingEveryEvent(4),
    );
    expect(reachOf(again, first)).toEqual({ end: 5 });
  });
});
