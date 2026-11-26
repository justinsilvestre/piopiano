import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { behindHeldBass } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindHeldBass.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
  type TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { unlikelyConditions } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import { authenticCadence } from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  chordId,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** C major over C, then D, F and B over the given bass, then C major again, then V⁷ on the downbeat. */
const neighbourOver = (bass: readonly TestNote[]): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      ...bass.slice(0, 1),
      right("E4", 0.5),
      right("G4", 0.5),
      right("C5", 0.5),
    ],
  },
  {
    at: 0.5,
    notes: [
      ...bass.slice(1),
      right("D4", 0.25),
      right("F4", 0.25),
      right("B4", 0.25),
    ],
  },
  {
    at: 0.75,
    notes: [right("E4", 0.25), right("G4", 0.25), right("C5", 0.25)],
  },
  {
    at: 1,
    notes: [
      left("G2", 0.5),
      right("D4", 0.5),
      right("F4", 0.5),
      right("B4", 0.5),
    ],
  },
];

const overHeldC = neighbourOver([left("C3", 1)]);
const overNewC = neighbourOver([left("E3", 0.5), left("C3", 0.5)]);

/** C major held through the passage, the chord the ranking prefers. */
const leader: ChordHypothesis = chordForTest("chord:0:C", [0, 3]);

/** C major over a held C, then B° with its F struck again, or with E struck in its place, then C major, then V⁷ on the downbeat. */
const restruckOverHeldC = (again: string): readonly TestEvent[] => [
  { at: 0, notes: [left("C3", 1), right("E4", 0.25), right("G4", 0.25)] },
  {
    at: 0.25,
    notes: [right("D4", 0.5), right("F4", 0.25), right("B4", 0.5)],
  },
  { at: 0.5, notes: [right(again, 0.25)] },
  {
    at: 0.75,
    notes: [right("E4", 0.25), right("G4", 0.25), right("C5", 0.25)],
  },
  {
    at: 1,
    notes: [
      left("G2", 0.5),
      right("D4", 0.5),
      right("F4", 0.5),
      right("B4", 0.5),
    ],
  },
];

/** A chord over D, F and B that the ranking has set aside, by default over the span from event 1 to event 2. */
function setAside(
  root: string,
  quality: Quality,
  [start, end]: readonly [number, number] = [1, 2],
): ChordHypothesis {
  return {
    ...chordForTest(`chord:${start}-${end}:${root}`, [start, end]),
    chord: chord(root, quality),
    status: "Unlikely",
    reasons: [
      { condition: unlikelyConditions.Chord, isMet: false, noteIds: [] },
    ],
  };
}

/** An authentic cadence in C major whose goal lasts the whole passage. */
const cadence: CadenceHypothesis = {
  kind: "Cadence",
  id: "cadence",
  layer: "Phrase",
  label: "PAC",
  claim: "An authentic cadence.",
  pattern: authenticCadence,
  start: 0,
  end: 3,
  status: "Ended",
  fit: 1,
  restsOn: [],
  reasons: [],
  cadence: "Authentic",
  key: key("C"),
  goalStart: 0,
  goalEnd: 3,
};

/** Where the rule ends B° offered from event 1 behind C major, once the passage is heard up to its downbeat. */
function endOfBehind(
  events: readonly TestEvent[],
  others: readonly Hypothesis[],
): number | undefined {
  const heard = heardUpTo(observe(stepsOf(events)), 4);
  const hypotheses = new Map(
    [leader, ...others].map((each) => [each.id, each] as const),
  );
  return behindHeldBass(hypotheses).endOf(
    heard,
    leader,
    chord("B", "Diminished"),
    1,
  );
}

/** The chords the rule offers behind C major once the passage is heard up to its downbeat. */
function offered(
  events: readonly TestEvent[],
  others: readonly Hypothesis[],
): readonly string[] {
  const heard = heardUpTo(observe(stepsOf(events)), 3);
  const hypotheses = new Map(
    [leader, ...others].map((each) => [each.id, each] as const),
  );
  const offers = behindHeldBass(hypotheses).offerOf(
    heard,
    leader,
    undefined,
    undefined,
    (event) => (event < 3 ? leader : undefined),
  );
  const list =
    offers === undefined ? [] : "chord" in offers ? [offers] : offers;
  return list.map((offer) => chordId(offer.chord));
}

describe("behindHeldBass", () => {
  describe("where B° is set aside over C held from C major", () => {
    it("offers B° behind C major", () => {
      expect(offered(overHeldC, [setAside("B", "Diminished")])).toEqual([
        chordId(chord("B", "Diminished")),
      ]);
    });
  });

  describe("where B° is set aside over C struck where the bass was E", () => {
    it("offers nothing", () => {
      expect(offered(overNewC, [setAside("B", "Diminished")])).toEqual([]);
    });
  });

  describe("where the notes heard leave out the third of the chord set aside", () => {
    it("offers nothing", () => {
      expect(offered(overHeldC, [setAside("E", "Minor")])).toEqual([]);
    });
  });

  describe("within the goal of an authentic cadence", () => {
    it("offers nothing", () => {
      expect(
        offered(overHeldC, [setAside("B", "Diminished"), cadence]),
      ).toEqual([]);
    });
  });

  describe("where B° set aside goes on over the held C with its F struck again", () => {
    it("ends B° where its longest reading over that bass ends", () => {
      expect(
        endOfBehind(restruckOverHeldC("F4"), [
          setAside("B", "Diminished", [1, 2]),
          setAside("B", "Diminished", [1, 3]),
        ]),
      ).toBe(3);
    });
  });

  describe("where a note outside B° is struck above the held C", () => {
    it("ends B° where its shortest reading ends", () => {
      expect(
        endOfBehind(restruckOverHeldC("E4"), [
          setAside("B", "Diminished", [1, 2]),
          setAside("B", "Diminished", [1, 3]),
        ]),
      ).toBe(2);
    });
  });
});
