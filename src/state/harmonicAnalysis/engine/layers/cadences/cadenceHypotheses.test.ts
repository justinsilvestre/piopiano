import { describe, expect, it } from "vitest";
import {
  chords,
  chordsToMeasureFour,
  labelsAtLastEventOf,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const tonic = ["C3", "E4", "G4", "C5"];

const dominant = ["G2", "D4", "G4", "B4"];

describe("cadences heard by the engine", () => {
  it("hears V in root position leading to I⁶ as an evaded cadence", () => {
    const events = chords(
      tonic,
      ["G2", "D4", "G4", "B4"],
      ["E3", "C4", "G4", "C5"],
    );
    expect(labelsOf(events, "Cadence")).toContain("Evaded cadence in C major");
  });

  it("hears no evaded cadence where V leads to I in root position", () => {
    const events = chords(tonic, ["G2", "D4", "G4", "B4"], tonic);
    expect(labelsOf(events, "Cadence")).not.toContain(
      "Evaded cadence in C major",
    );
  });

  it("hears IV leading to I as a plagal cadence", () => {
    const events = chordsToMeasureFour(tonic, ["F3", "F4", "A4", "C5"], tonic);
    expect(labelsOf(events, "Cadence")).toContain("Plagal cadence in C major");
  });

  it("hears V in root position leading to vi as a deceptive cadence", () => {
    const events = chordsToMeasureFour(
      tonic,
      ["G2", "D4", "G4", "B4"],
      ["A2", "C4", "E4", "C5"],
    );
    expect(labelsOf(events, "Cadence")).toContain(
      "Deceptive cadence in C major",
    );
  });

  it("hears V leading to a major tonic in minor, a Picardy third, as an authentic cadence", () => {
    const events = chordsToMeasureFour(
      ["A2", "E4", "A4", "C5"],
      ["D3", "D4", "F4", "A4"],
      ["A2", "E4", "A4", "C5"],
      ["E3", "E4", "G#4", "B4"],
      ["A2", "C#4", "E4", "A4"],
    );
    expect(labelsOf(events, "Cadence")).toContain(
      "Perfect authentic cadence in A minor",
    );
  });

  it("hears iv⁶ leading to V in minor as a Phrygian half cadence", () => {
    const events = chordsToMeasureFour(
      ["A2", "E4", "A4", "C5"],
      ["F3", "D4", "A4", "D5"],
      ["E3", "E4", "G#4", "B4"],
    );
    expect(labelsOf(events, "Cadence")).toContain(
      "Phrygian half cadence in A minor",
    );
  });

  it("hears a half cadence on V arriving on the downbeat of the phrase's fourth measure", () => {
    const events = chordsToMeasureFour(tonic, dominant);
    expect(labelsOf(events, "Cadence")).toContain("Half cadence in C major");
  });

  it("hears no half cadence as V arrives from I on a weak beat of the third measure", () => {
    const events = chords(tonic, tonic, tonic, tonic, tonic, dominant);
    expect(labelsAtLastEventOf(events, "Cadence")).not.toContain(
      "Half cadence in C major",
    );
  });

  it("hears no half cadence as V arrives from I after the downbeat of the phrase's fourth measure", () => {
    const events = chords(...Array.from({ length: 7 }, () => tonic), dominant);
    expect(labelsAtLastEventOf(events, "Cadence")).not.toContain(
      "Half cadence in C major",
    );
  });

  it("hears a half cadence on V reached from IV⁶, the bass coming down from 6̂", () => {
    const events = chords(
      tonic,
      tonic,
      tonic,
      tonic,
      ["A2", "C4", "F4", "C5"],
      dominant,
    );
    expect(labelsOf(events, "Cadence")).toContain("Half cadence in C major");
  });

  it("hears a half cadence on V landing on a downbeat after IV held through the measure before", () => {
    const subdominant = ["F2", "C4", "F4", "A4"];
    const events = chords(tonic, tonic, subdominant, subdominant, dominant);
    expect(labelsOf(events, "Cadence")).toContain("Half cadence in C major");
  });

  it("hears V⁶ leading to I as an inverted imperfect authentic cadence", () => {
    const events = chordsToMeasureFour(tonic, ["B2", "D4", "G4", "D5"], tonic);
    expect(labelsOf(events, "Cadence")).toContain(
      "Inverted imperfect authentic cadence in C major",
    );
  });

  it("hears vii°⁶ leading to I as a leading-tone imperfect authentic cadence", () => {
    const events = chordsToMeasureFour(tonic, ["D3", "F4", "B4", "D5"], tonic);
    expect(labelsOf(events, "Cadence")).toContain(
      "Leading-tone imperfect authentic cadence in C major",
    );
  });

  it("hears no cadence on a tonic heard without its root", () => {
    const events = chords(
      ["Bb2", "D4", "F4", "Bb4"],
      ["Eb3", "G4", "C5"],
      ["F3", "A4", "C5"],
      ["D3", "F4", "D5"],
    );
    expect(labelsOf(events, "Cadence")).not.toContain(
      "Evaded cadence in B♭ major",
    );
  });

  it("ends a cadence's goal where the goal chord ends, though its bass moves to another member first", () => {
    const events = chords(
      ...Array.from({ length: 5 }, () => tonic),
      ["G2", "D4", "F4", "B4"],
      tonic,
      ["E3", "C4", "G4", "C5"],
      ["F2", "C4", "F4", "A4"],
      ["F2", "C4", "F4", "A4"],
    );
    expect(goalEndsOf(events, "Perfect authentic cadence in C major")).toEqual([
      events.length - 2,
    ]);
  });
});

describe("V above a tonic pedal leading to I", () => {
  const held = { name: "C3", length: 1.5, hand: "LeftHand" as const };
  const upper = (at: number, names: readonly string[]) => ({
    at,
    notes: names.map((name) => ({ name, length: 0.5 })),
  });
  const events: readonly TestEvent[] = [
    ...chordsToMeasureFour(tonic, dominant, tonic),
    {
      at: 3.5,
      notes: [held, { name: "E4", length: 0.5 }, { name: "C5", length: 0.5 }],
    },
    upper(4, ["D4", "G4", "B4"]),
    upper(4.5, ["E4", "G4", "C5"]),
  ];

  it("is no perfect authentic cadence, since the V is not heard in root position", () => {
    expect(startsOf(events, "Perfect authentic cadence in C major")).toEqual([
      6,
    ]);
  });

  it("is an inverted imperfect authentic cadence", () => {
    expect(
      startsOf(events, "Inverted imperfect authentic cadence in C major"),
    ).toEqual([9]);
  });
});

describe("V above a tonic pedal struck again under it, leading to I", () => {
  /** The tonic's root struck in the bass under the given upper notes. */
  const overPedal = (at: number, upper: readonly string[]) => ({
    at,
    notes: [
      { name: "C3", length: 0.5, hand: "LeftHand" as const },
      ...upper.map((name) => ({ name, length: 0.5 })),
    ],
  });
  const events: readonly TestEvent[] = [
    ...chordsToMeasureFour(tonic, dominant, tonic),
    overPedal(3.5, ["E4", "C5"]),
    overPedal(4, ["D4", "G4", "B4"]),
    overPedal(4.5, ["E4", "G4", "C5"]),
  ];

  it("is no perfect authentic cadence, since the V is not heard in root position", () => {
    expect(startsOf(events, "Perfect authentic cadence in C major")).toEqual([
      6,
    ]);
  });
});

describe("an authentic cadence whose tonic arrives under 2̂", () => {
  const dominant = ["G2", "D4", "G4", "B4", "D5"];
  /** Tonic chords, then the given chord on the last beats of the third measure. */
  const leadingTo = (last: readonly string[]) =>
    chords(...Array.from({ length: 5 }, () => tonic), last);
  const tonicUnder = (top: string) => ({
    at: 3,
    notes: [
      { name: "C3", length: 0.5, hand: "LeftHand" as const },
      { name: "E4", length: 0.5 },
      { name: "G4", length: 0.5 },
      { name: top, length: 0.25 },
    ],
  });
  const resolvedTo = (name: string) => ({
    at: 3.25,
    notes: [{ name, length: 0.25 }],
  });
  const struckOver = [
    ...leadingTo(dominant),
    tonicUnder("D5"),
    resolvedTo("C5"),
  ];
  /** The event at which the tonic's bass arrives. */
  const arrival = struckOver.length - 2;

  it("hears it as perfect once 2̂ resolves to 1̂ within the beat", () => {
    expect(labelsOf(struckOver, "Cadence")).toContain(
      "Perfect authentic cadence in C major",
    );
  });

  it("hears it as imperfect while 2̂ has not yet resolved", () => {
    expect(labelsAt(struckOver, arrival)).toContain(
      "Imperfect authentic cadence in C major",
    );
  });

  it("places it where the tonic's bass arrives", () => {
    expect(
      startsOf(struckOver, "Perfect authentic cadence in C major"),
    ).toEqual([arrival]);
  });

  it("hears it as perfect where 2̂ is held over the tonic's bass and resolves", () => {
    const held = [
      ...leadingTo(["G2", "D4", "G4", "B4"]),
      {
        at: 2.5,
        notes: [{ name: "D5", length: 0.75 }],
      },
      {
        at: 3,
        notes: [
          { name: "C3", length: 0.5, hand: "LeftHand" as const },
          { name: "E4", length: 0.5 },
          { name: "G4", length: 0.5 },
        ],
      },
      resolvedTo("C5"),
    ].sort((one, other) => one.at - other.at);
    expect(labelsOf(mergedByTime(held), "Cadence")).toContain(
      "Perfect authentic cadence in C major",
    );
  });

  it("hears it as perfect where 2̂ resolves to 1̂ on a beat as strong as the tonic's arrival", () => {
    const offBeat = [
      ...chords(...Array.from({ length: 5 }, () => tonic)),
      {
        at: 2.5,
        notes: dominant.map((name, index) => ({
          name,
          length: 0.625,
          ...(index === 0 ? { hand: "LeftHand" as const } : {}),
        })),
      },
      { ...tonicUnder("D5"), at: 3.125 },
      { ...resolvedTo("C5"), at: 3.375 },
    ];
    expect(labelsOf(offBeat, "Cadence")).toContain(
      "Perfect authentic cadence in C major",
    );
  });

  it("hears it as perfect where the bass alone moves to the tonic's fifth before 2̂ resolves to 1̂", () => {
    const bassBetween = [
      ...chords(...Array.from({ length: 5 }, () => tonic)),
      {
        at: 2.5,
        notes: dominant.map((name, index) => ({
          name,
          length: 0.625,
          ...(index === 0 ? { hand: "LeftHand" as const } : {}),
        })),
      },
      {
        at: 3.125,
        notes: [
          { name: "C3", length: 0.125, hand: "LeftHand" as const },
          { name: "E4", length: 0.25 },
          { name: "G4", length: 0.25 },
          { name: "D5", length: 0.25 },
        ],
      },
      {
        at: 3.25,
        notes: [{ name: "G2", length: 0.125, hand: "LeftHand" as const }],
      },
      {
        at: 3.375,
        notes: [
          { name: "C3", length: 0.125, hand: "LeftHand" as const },
          { name: "C5", length: 0.25 },
        ],
      },
    ];
    expect(labelsOf(bassBetween, "Cadence")).toContain(
      "Perfect authentic cadence in C major",
    );
  });

  it("hears it as imperfect where 2̂ moves on by leap", () => {
    expect(
      labelsOf(
        [...leadingTo(dominant), tonicUnder("D5"), resolvedTo("G5")],
        "Cadence",
      ),
    ).not.toContain("Perfect authentic cadence in C major");
  });
});

/** The events with those at the same time joined into one. */
function mergedByTime(events: readonly TestEvent[]): readonly TestEvent[] {
  const byTime = new Map<number, TestEvent["notes"][number][]>();
  for (const each of events)
    byTime.set(each.at, [...(byTime.get(each.at) ?? []), ...each.notes]);
  return [...byTime].map(([at, notes]) => ({ at, notes }));
}

/** The labels of the live cadences at the event, as heard then. */
function labelsAt(events: readonly TestEvent[], event: number) {
  const snapshot = snapshotsOf(events)[event];
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Cadence" && isLive(each) ? [each.label] : [],
  );
}

/** Where the live cadences with the label are heard from, once the whole passage is heard. */
function startsOf(events: readonly TestEvent[], label: string) {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Cadence" && isLive(each) && each.label === label
      ? [each.start]
      : [],
  );
}

/** Where the goals of the live cadences with the label end, once the whole passage is heard. */
function goalEndsOf(
  events: readonly TestEvent[],
  label: string,
): readonly (number | undefined)[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Cadence" && isLive(each) && each.label === label
      ? [each.goalEnd]
      : [],
  );
}
