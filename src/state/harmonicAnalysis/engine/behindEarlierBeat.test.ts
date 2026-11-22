import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** The live chords offered behind others at the end of the passage. */
function offeredBehind(events: readonly TestEvent[]) {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const chords = [...snapshot.hypotheses.values()].filter(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.behind?.rule === "earlierBeat",
  );
  return { snapshot, chords };
}

/** B and G♯ on the downbeat, then E, G♯ and D on the second beat, with the first beat's notes held for the given length. */
const seventhAfterNotesHeld = (length: number): readonly TestEvent[] => [
  { at: 0, notes: [left("B3", length), right("G#4", length)] },
  {
    at: 1 / 4,
    notes: [left("E3", 1 / 4), right("G#4", 1 / 4), right("D5", 1 / 4)],
  },
];

describe("behindEarlierBeat", () => {
  describe("where a chord's notes on a stronger earlier beat come before the notes that tell it apart", () => {
    const held = seventhAfterNotesHeld(1 / 4);

    it("offers the chord from the earlier beat behind the chord opened later", () => {
      expect(
        offeredBehind(held).chords.map((each) => [
          chordId(each.chord),
          each.start,
        ]),
      ).toEqual([["E7", 0]]);
    });

    it("offers it half as likely as the chord it is offered behind", () => {
      const { snapshot, chords } = offeredBehind(held);
      expect(snapshot.likelihoods.get(chords[0]?.id ?? "")).toBe(0.5);
    });

    it("leaves the chords preferred as they were", () => {
      expect(
        offeredBehind(held).snapshot.rankings.Chord?.best.map(
          (each) => each.id,
        ),
      ).toEqual(["chord:0:G♯m", "chord:1:E7"]);
    });

    it("names it over the bass heard from the earlier beat", () => {
      expect(
        offeredBehind(held).chords[0]?.basses.map((each) => each.member),
      ).toEqual([2, 0]);
    });
  });

  it("leaves an authentic cadence from the chord opened later resting on that chord alone", () => {
    const toTonic: readonly TestEvent[] = [
      {
        at: 0,
        notes: [left("A2", 1 / 2), right("C#4", 1 / 2), right("E4", 1 / 2)],
      },
      {
        at: 1 / 2,
        notes: [left("D3", 1 / 2), right("F#4", 1 / 2), right("A4", 1 / 2)],
      },
      { at: 1, notes: [left("B3", 1 / 4), right("G#4", 1 / 4)] },
      {
        at: 5 / 4,
        notes: [left("E3", 1 / 4), right("G#4", 1 / 4), right("D5", 1 / 4)],
      },
      {
        at: 3 / 2,
        notes: [left("A2", 1 / 2), right("C#5", 1 / 2), right("E4", 1 / 2)],
      },
    ];
    const { snapshot, chords } = offeredBehind(toTonic);
    const behindIds = new Set(chords.map((each) => each.id));
    const groundsBehind = [...snapshot.hypotheses.values()].flatMap((each) =>
      each.kind === "Cadence" && each.cadence === "Authentic" && isLive(each)
        ? each.restsOn.filter((id) => {
            const ground = snapshot.hypotheses.get(id);
            return ground?.kind === "Numeral" && behindIds.has(ground.chordId);
          })
        : [],
    );
    expect(groundsBehind).toEqual([]);
  });

  it("offers nothing from the earlier beat across a rest", () => {
    expect(offeredBehind(seventhAfterNotesHeld(1 / 8)).chords).toEqual([]);
  });

  it("offers nothing from an earlier beat the meter accents more weakly", () => {
    const seventhAfterItsUpperNotes: readonly TestEvent[] = [
      { at: 0, notes: [left("B3", 3 / 4), right("D#5", 1 / 4)] },
      { at: 1 / 4, notes: [right("G#4", 1 / 2)] },
      { at: 1 / 2, notes: [right("E4", 1 / 4), right("D5", 1 / 4)] },
    ];
    expect(offeredBehind(seventhAfterItsUpperNotes).chords).toEqual([]);
  });
});
