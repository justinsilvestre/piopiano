import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { derivedCadentialSixFours } from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** Chords written from the bass up, the bass in the left hand, each at its time in whole notes and lasting a quarter of a whole note. */
function chords(
  ...timed: readonly (readonly [number, readonly string[]])[]
): readonly TestEvent[] {
  return timed.map(([at, [bass = "C3", ...upper]]) => ({
    at,
    notes: [
      { name: bass, length: 0.25, hand: "LeftHand" as const },
      ...upper.map((name) => ({ name, length: 0.25 })),
    ],
  }));
}

const ii6 = ["F3", "F4", "A4", "D5"];
const sixFour = ["G2", "E4", "G4", "C5"];
const V7 = ["G2", "D4", "F4", "B4"];

/** The cadential six-four's fit in C major as the last event is heard, or undefined if none is open or confirmed. */
function sixFourSupport(events: readonly TestEvent[]): number | undefined {
  const snapshot = snapshotsOf(events)[events.length - 1];
  return [...(snapshot?.hypotheses.values() ?? [])].find(
    (each) =>
      each.kind === "EmbellishingChord" &&
      each.role === "Cadential" &&
      each.label === "Cad⁶₄" &&
      each.status !== "Closed" &&
      each.key?.tonic.letter === "C" &&
      each.key?.mode === "Major",
  )?.fit;
}

describe("cadential six-fours heard by the engine", () => {
  it("opens on the six-four with only its sonority known", () => {
    expect(sixFourSupport(chords([0.5, ii6], [1, sixFour]))).toBeCloseTo(1 / 3);
  });

  it("confirms it on the downbeat once V⁷ follows over the same bass", () => {
    expect(sixFourSupport(chords([0.5, ii6], [1, sixFour], [1.5, V7]))).toBe(1);
  });

  it("leaves the accent unmet when the six-four falls on the weaker beat", () => {
    expect(
      sixFourSupport(chords([0.75, ii6], [1.5, sixFour], [2, V7])),
    ).toBeCloseTo(2 / 3);
  });
});

describe("derivedCadentialSixFours", () => {
  /**
   * The live cadential six-fours found once ii⁶, I⁶₄ struck twice, and V⁷ in C major are heard with a second reading of the six-four,
   * which ends at the given event, or is still sounding.
   */
  function withSecondReading(end: number | undefined) {
    const snapshot = snapshotsOf(
      chords([0.5, ii6], [1, sixFour], [1.25, sixFour], [1.5, V7]),
    ).at(-1);
    if (snapshot === undefined) throw new Error("No snapshot");
    const hypotheses = new Map(snapshot.hypotheses);
    const cadential = [...hypotheses.values()].find(isLiveCadential);
    const numeral = hypotheses.get(cadential?.restsOn[0] ?? "");
    if (numeral?.kind !== "Numeral") throw new Error("No six-four");
    const chord = hypotheses.get(numeral.chordId) as ChordHypothesis;
    const status = end === undefined ? "Open" : "Ended";
    const other = { ...chord, id: `${chord.id}:other`, end, status } as const;
    const otherNumeral = {
      ...numeral,
      id: `${numeral.id}:other`,
      end,
      status,
      chordId: other.id,
      restsOn: [other.id, ...numeral.restsOn.slice(1)],
    } as const;
    hypotheses.set(other.id, other);
    hypotheses.set(otherNumeral.id, otherNumeral);
    const changes = new Map([
      [other.id, undefined],
      [otherNumeral.id, undefined],
    ]);
    return derivedCadentialSixFours(snapshot.heard, hypotheses, changes).filter(
      isLiveCadential,
    );
  }

  it("finds one cadential six-four over two readings of the six-four", () => {
    expect(withSecondReading(undefined)).toHaveLength(1);
  });

  it("confirms it by a resolution that begins where one reading ends", () => {
    expect(withSecondReading(undefined)[0]?.fit).toBe(1);
  });

  it("stays confirmed when the other reading ends where nothing resolves it", () => {
    expect(withSecondReading(2)[0]?.fit).toBe(1);
  });
});

describe("cadential six-fours heard within a V", () => {
  const left = "LeftHand" as const;
  /** I, ii⁶, then over G2 the given upper notes for an eighth each, then I, in C major. */
  function overDominantBass(
    first: readonly string[],
    second: readonly string[],
  ): readonly TestEvent[] {
    const eighths = (names: readonly string[]) =>
      names.map((name) => ({ name, length: 0.125 }));
    return [
      { at: 0, notes: chords([0, ["C3", "E4", "G4", "C5"]])[0]?.notes ?? [] },
      { at: 0.25, notes: chords([0, ii6])[0]?.notes ?? [] },
      {
        at: 0.5,
        notes: [{ name: "G2", length: 0.25, hand: left }, ...eighths(first)],
      },
      { at: 0.625, notes: eighths(second) },
      {
        at: 0.75,
        notes: chords([0, ["C3", "E4", "G4", "C5"]])[0]?.notes ?? [],
      },
    ];
  }

  /** The live cadential six-fours at the event once the passage is heard, with the hypotheses heard. */
  function cadentialAt(events: readonly TestEvent[], event: number) {
    const snapshot = snapshotsOf(events).at(-1);
    if (snapshot === undefined) throw new Error("No snapshot");
    const found = [...snapshot.hypotheses.values()].filter(
      (each) => isLiveCadential(each) && each.start === event,
    );
    return { found, snapshot };
  }

  /** The numeral of V in C major that begins at the event, among the hypotheses. */
  function dominantAt(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    event: number,
  ) {
    return [...hypotheses.values()].find(
      (each) =>
        each.kind === "Numeral" &&
        each.start === event &&
        each.numeral.text === "V" &&
        keyId(each.key) === "C",
    );
  }

  const sixFourThenV = overDominantBass(["E5", "C5"], ["D5", "B4"]);

  it("rests on the V heard from the six-four on, once its sixth and fourth step down", () => {
    const { found, snapshot } = cadentialAt(sixFourThenV, 2);
    expect(found[0]?.restsOn).toContain(dominantAt(snapshot.hypotheses, 2)?.id);
  });

  it("is found from that V alone where no reading of the six-four as I is live", () => {
    const { snapshot } = cadentialAt(sixFourThenV, 2);
    const hypotheses = new Map(snapshot.hypotheses);
    const changes = new Map<string, Hypothesis | undefined>();
    for (const each of hypotheses.values())
      if (
        each.kind === "Numeral" &&
        each.start === 2 &&
        each.label === "C: I⁶₄"
      ) {
        hypotheses.set(each.id, { ...each, status: "Closed" });
        changes.set(each.id, each);
      }
    expect(
      derivedCadentialSixFours(snapshot.heard, hypotheses, changes).filter(
        (each) => isLiveCadential(each) && each.start === 2,
      ),
    ).toHaveLength(1);
  });

  it("names none over a V whose fourth alone is an embellishing tone", () => {
    expect(
      cadentialAt(overDominantBass(["D5", "C5"], ["D5", "B4"]), 2).found,
    ).toEqual([]);
  });
});

function isLiveCadential(each: Hypothesis): boolean {
  return (
    each.kind === "EmbellishingChord" &&
    each.role === "Cadential" &&
    isLive(each)
  );
}
