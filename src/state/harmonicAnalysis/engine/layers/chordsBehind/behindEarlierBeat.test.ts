import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { behindEarlierBeat } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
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

/**
 * A C-major triad for half a measure with its C held over the downbeat, then on the downbeat G and D under G,
 * with the given note in the bass, and the given note after the C a sixteenth later, then a C-major triad again.
 */
const heldOverTheDownbeat = (
  bass: string,
  afterTheC: string,
): readonly TestEvent[] => [
  {
    at: 1 / 2,
    notes: [
      left("C3", 1 / 2),
      right("E4", 1 / 2),
      right("G4", 1 / 2),
      right("C5", 9 / 16),
    ],
  },
  {
    at: 1,
    notes: [
      left(bass, bass === "G2" ? 1 / 2 : 1 / 16),
      right("D4", 1 / 2),
      right("G4", 1 / 2),
    ],
  },
  {
    at: 17 / 16,
    notes: [
      ...(bass === "G2" ? [] : [left("G2", 7 / 16)]),
      right(afterTheC, 7 / 16),
    ],
  },
  {
    at: 3 / 2,
    notes: [
      left("C3", 1 / 2),
      right("E4", 1 / 2),
      right("G4", 1 / 2),
      right("C5", 1 / 2),
    ],
  },
];

/** A, D, then E7 with its B and G♯ a beat before its root and seventh, then A: a progression through a chord offered from the earlier beat. */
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

/** C, then F with its C held over the downbeat, then G whose third the C delays, then C: a progression through a chord offered from the downbeat. */
const throughTheSuspension: readonly TestEvent[] = [
  {
    at: 0,
    notes: [left("C3", 1 / 2), right("E4", 1 / 2), right("G4", 1 / 2)],
  },
  {
    at: 1 / 2,
    notes: [
      left("F3", 1 / 2),
      right("F4", 1 / 2),
      right("A4", 1 / 2),
      right("C5", 9 / 16),
    ],
  },
  {
    at: 1,
    notes: [left("G2", 1 / 2), right("D4", 1 / 2), right("G4", 1 / 2)],
  },
  { at: 17 / 16, notes: [right("B4", 7 / 16)] },
  {
    at: 3 / 2,
    notes: [
      left("C3", 1 / 2),
      right("E4", 1 / 2),
      right("G4", 1 / 2),
      right("C5", 1 / 2),
    ],
  },
];

/** An F-major triad for half a measure with its A held over the downbeat, then G and D on the downbeat, the A rising to B a sixteenth later, then C. */
const retardation: readonly TestEvent[] = [
  {
    at: 1 / 2,
    notes: [
      left("F3", 1 / 2),
      right("F4", 1 / 2),
      right("C5", 1 / 2),
      right("A4", 9 / 16),
    ],
  },
  { at: 1, notes: [left("G2", 1 / 2), right("D4", 1 / 2)] },
  { at: 17 / 16, notes: [right("B4", 7 / 16)] },
  {
    at: 3 / 2,
    notes: [
      left("C3", 1 / 2),
      right("E4", 1 / 2),
      right("G4", 1 / 2),
      right("C5", 1 / 2),
    ],
  },
];

/**
 * A3 under B3, D4 and G♯4 on the downbeat for two beats, E3 alone on the second beat, then A2, C♯4 and A4:
 * A major with its third and root delayed, where B3 has no next note in its line.
 */
const innerVoiceWithoutLine: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      left("A3", 1 / 2),
      right("B3", 1 / 2),
      right("D4", 1 / 2),
      right("G#4", 1 / 2),
    ],
  },
  { at: 1 / 4, notes: [left("E3", 1 / 4)] },
  {
    at: 1 / 2,
    notes: [left("A2", 1 / 2), right("C#4", 1 / 2), right("A4", 1 / 2)],
  },
];

/** B and D♯ on the downbeat, the D♯ struck with no note before it and moving to D, then G♯ and E: E7 with its seventh delayed by a neighbour. */
const unpreparedNeighbour: readonly TestEvent[] = [
  { at: 0, notes: [left("B3", 3 / 4), right("D#5", 1 / 4)] },
  { at: 1 / 4, notes: [right("G#4", 1 / 2)] },
  { at: 1 / 2, notes: [right("E4", 1 / 4), right("D5", 1 / 4)] },
];

/** B and G♯ on the downbeat, then A for a sixteenth on the weaker half of the beat, then E and D on the second beat, with A stepping to B only after them: E7 with a passing tone before it. */
const passingAfterTheChange: readonly TestEvent[] = [
  { at: 0, notes: [left("B3", 1 / 4), right("G#4", 1 / 8)] },
  { at: 1 / 8, notes: [right("A4", 1 / 16)] },
  { at: 1 / 4, notes: [left("E3", 1 / 4), right("D5", 1 / 4)] },
  { at: 5 / 16, notes: [right("B4", 3 / 16)] },
];

/** A C-major triad with its C held over the downbeat of G and D under G, then A a sixteenth later and B, which resolves the C. */
const embellishedSuspension: readonly TestEvent[] = [
  {
    at: 1 / 2,
    notes: [
      left("C3", 1 / 2),
      right("E4", 1 / 2),
      right("G4", 1 / 2),
      right("C5", 9 / 16),
    ],
  },
  { at: 1, notes: [left("G2", 1 / 2), right("D4", 1 / 2)] },
  { at: 17 / 16, notes: [right("A4", 1 / 16)] },
  { at: 9 / 8, notes: [right("B4", 3 / 8)] },
  {
    at: 3 / 2,
    notes: [
      left("C3", 1 / 2),
      right("E4", 1 / 2),
      right("G4", 1 / 2),
      right("C5", 1 / 2),
    ],
  },
];

/** A C-major triad, then B alone on the downbeat with an escape tone C before V⁷ on the third beat, then the triad again. */
const escapeToneBeforeTheChange: readonly TestEvent[] = [
  {
    at: 0,
    notes: [left("C3", 1), right("E4", 1), right("G4", 1), right("C5", 1)],
  },
  { at: 1, notes: [right("B4", 3 / 8)] },
  { at: 11 / 8, notes: [right("C5", 1 / 8)] },
  {
    at: 3 / 2,
    notes: [
      left("G2", 1 / 2),
      right("B3", 1 / 2),
      right("D4", 1 / 2),
      right("F4", 1 / 2),
    ],
  },
  {
    at: 2,
    notes: [left("C3", 1), right("E4", 1), right("G4", 1), right("C5", 1)],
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

  it("leaves no progression resting on the chord offered from the earlier beat", () => {
    const { snapshot, chords } = offeredBehind(throughTheSuspension);
    const behindIds = new Set(chords.map((each) => each.id));
    const groundsBehind = [...snapshot.hypotheses.values()].flatMap((each) =>
      each.kind === "Progression" && isLive(each)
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
      { at: 0, notes: [left("B3", 3 / 4), right("F#5", 1 / 4)] },
      { at: 1 / 4, notes: [right("G#4", 1 / 2)] },
      { at: 1 / 2, notes: [right("E4", 1 / 4), right("D5", 1 / 4)] },
    ];
    expect(offeredBehind(seventhAfterItsUpperNotes).chords).toEqual([]);
  });
  describe("where a suspension on the downbeat over the chord's bass delays its third", () => {
    const suspension = heldOverTheDownbeat("G2", "B4");

    it("offers the chord from the downbeat behind the chord opened at the resolution", () => {
      expect(
        offeredBehind(suspension).chords.map((each) => [
          chordId(each.chord),
          each.start,
        ]),
      ).toEqual([["G", 1]]);
    });

    it("offers it half as likely as the chord it is offered behind", () => {
      const { snapshot, chords } = offeredBehind(suspension);
      expect(snapshot.likelihoods.get(chords[0]?.id ?? "")).toBe(0.5);
    });

    it("leaves the chords preferred as they were", () => {
      expect(
        offeredBehind(suspension).snapshot.rankings.Chord?.best.map(
          (each) => each.id,
        ),
      ).toEqual(["chord:0-2:C", "chord:2:G", "chord:3:C"]);
    });
  });

  it("offers nothing from the downbeat where the note held over it does not move by step", () => {
    expect(offeredBehind(heldOverTheDownbeat("G2", "E5")).chords).toEqual([]);
  });

  it("offers nothing from the downbeat over a bass outside the chord", () => {
    expect(offeredBehind(heldOverTheDownbeat("A2", "B4")).chords).toEqual([]);
  });

  it("offers the chord from the downbeat over a dissonance with no note before it in its line", () => {
    expect(
      offeredBehind(unpreparedNeighbour).chords.map((each) => [
        chordId(each.chord),
        each.start,
      ]),
    ).toEqual([["E7", 0]]);
  });

  it("offers the chord from the downbeat over an inner voice with no next note in its line, where a member a step from it follows", () => {
    expect(
      offeredBehind(innerVoiceWithoutLine).chords.map((each) => [
        chordId(each.chord),
        each.start,
      ]),
    ).toContainEqual(["A", 0]);
  });

  it("offers the chord from the downbeat over a suspension embellished by a weaker note that steps on", () => {
    expect(
      offeredBehind(embellishedSuspension).chords.map((each) => [
        chordId(each.chord),
        each.start,
      ]),
    ).toEqual([["G", 1]]);
  });

  it("offers the chord from the downbeat where a retardation delays its third, where no other chord is heard, as a chord of its own", () => {
    const { snapshot } = offeredBehind(retardation);
    expect(
      [...snapshot.hypotheses.values()].flatMap((each) =>
        each.kind === "Chord" && isLive(each) && each.start === 1
          ? [[chordId(each.chord), each.behind === undefined]]
          : [],
      ),
    ).toContainEqual(["G", true]);
  });

  it("offers the chord from the downbeat over a weaker passing note that steps on just after the chord opened", () => {
    expect(
      offeredBehind(passingAfterTheChange).chords.map((each) => [
        chordId(each.chord),
        each.start,
      ]),
    ).toContainEqual(["E7", 0]);
  });

  it("offers the chord from the downbeat over an escape tone struck after it", () => {
    expect(
      offeredBehind(escapeToneBeforeTheChange).chords.map((each) => [
        chordId(each.chord),
        each.start,
      ]),
    ).toContainEqual(["G7", 1]);
  });

  describe("where the bass on the stronger beat is a pedal point beneath the chord", () => {
    it("offers the chord from that beat", () => {
      expect(startOverPedal("A2")).toBe(3);
    });

    it("offers nothing where that bass is neither the tonic nor the dominant", () => {
      expect(startOverPedal("F2")).toBeUndefined();
    });
  });

  it("offers no augmented sixth chord from a beat where its lowered sixth degree is not sounding", () => {
    expect(
      offeredBehind(augmentedSixthOverItsArpeggio).chords.map((each) =>
        chordId(each.chord),
      ),
    ).not.toContain("B♭It⁺⁶");
  });
});

/** A beat of the right hand's figure of G♯5, D5 and D6 over the octave given in the left hand. */
const figureOver = (at: number, bass: readonly string[]): TestEvent[] => [
  {
    at,
    notes: [
      ...bass.map((name) => left(name, 1 / 4)),
      right("G#5", 1 / 16),
      right("D5", 1 / 8),
    ],
  },
  { at: at + 1 / 16, notes: [right("D6", 1 / 16)] },
  { at: at + 1 / 8, notes: [right("G#5", 1 / 16), right("D5", 1 / 8)] },
  { at: at + 3 / 16, notes: [right("D6", 1 / 16)] },
];

/**
 * A measure of G major, then that figure over B♭, F, D and B♭ in the bass, then A major:
 * the Italian sixth on B♭ opens again on the fourth beat, and the third beat has D in the bass with no B♭ sounding.
 */
const augmentedSixthOverItsArpeggio: readonly TestEvent[] = [
  {
    at: 0,
    notes: [left("G2", 1), right("B3", 1), right("D4", 1), right("G4", 1)],
  },
  ...figureOver(1, ["Bb2", "Bb3"]),
  ...figureOver(5 / 4, ["F3", "F4"]),
  ...figureOver(3 / 2, ["D3", "D4"]),
  ...figureOver(7 / 4, ["Bb2", "Bb3"]),
  {
    at: 2,
    notes: [left("A3", 1), right("E5", 1), right("A5", 1), right("C#6", 1)],
  },
];

const A_MINOR = { tonic: { letter: "A", alter: 0 }, mode: "Minor" } as const;

/**
 * A minor, with E under its dominant once, then on the downbeat the given bass under B and D,
 * and on the second beat that bass again under E and G♯: where the bass is A, a tonic pedal under E⁷.
 */
const overPedal = (bass: string): readonly TestEvent[] => [
  {
    at: 0,
    notes: [left("A2", 1 / 4), right("C4", 1 / 4), right("E4", 1 / 4)],
  },
  {
    at: 1 / 4,
    notes: [left("E2", 1 / 4), right("B3", 1 / 4), right("G#4", 1 / 4)],
  },
  {
    at: 1 / 2,
    notes: [left(bass, 1 / 2), right("C4", 1 / 2), right("E4", 1 / 2)],
  },
  { at: 1, notes: [left(bass, 1 / 4), right("B3", 1 / 2), right("D4", 1 / 2)] },
  {
    at: 5 / 4,
    notes: [left(bass, 1 / 4), right("E4", 1 / 4), right("G#4", 1 / 4)],
  },
];

/** The chord the passage above prefers at the event, and E⁷ as the passage over the tonic pedal hears it. */
function chordsOf(bass: string) {
  const { hypotheses, rankings } = snapshotsOf(overPedal(bass)).at(
    -1,
  ) as Snapshot;
  const chordAt = (event: number) => {
    const found = hypotheses.get(
      rankings.Chord?.best.find((each) => each.from <= event && event < each.to)
        ?.id ?? "",
    );
    return found?.kind === "Chord" ? found : undefined;
  };
  return { hypotheses, chordAt };
}

/**
 * The event E⁷ is offered from, behind E⁷ heard from the second beat of the passage above in A minor,
 * with the chord the passage prefers before the downbeat taken up to the second beat.
 */
function startOverPedal(bass: string): number | undefined {
  const { heard } = snapshotsOf(overPedal(bass)).at(-1) as Snapshot;
  const { chordAt } = chordsOf(bass);
  const leader = [...chordsOf("A2").hypotheses.values()].find(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" && chordId(each.chord) === "E7",
  );
  if (leader === undefined) throw new Error("E7 is not heard");
  const before = chordAt(2);
  const offer = behindEarlierBeat.offerOf(
    heard,
    { ...leader, start: 4 },
    A_MINOR,
    before,
    (event) => (event < 4 ? chordAt(event) : leader),
  );
  return offer !== undefined && "chord" in offer ? offer.start : undefined;
}
