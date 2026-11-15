import { describe, expect, it } from "vitest";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/toAnalysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { reductionOf } from "#state/harmonicAnalysis/reduction.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;

const mostLikelyAt = (eventIndex: number) =>
  reductionOf(
    analysis,
    eventIndex,
    interpretationsAt(analysis, eventIndex)[0]?.memberIds ?? new Set(),
  );

const names = (notes: readonly { midi: number }[]) =>
  notes.map((note) => note.midi);

describe("reductionOf, on the opening of Clementi's Sonatina", () => {
  it("hears measures 1 to 3 as one C-major sonority over the C in the bass", () => {
    expect(mostLikelyAt(last)[0]?.bass?.midi).toBe(48);
  });

  it("keeps the melody's C above it, leaving out the notes that arpeggiate or decorate it", () => {
    expect(names(mostLikelyAt(last)[0]?.upper ?? [])).toEqual([72]);
  });

  it("hears measure 4 over the G in the bass", () => {
    expect(mostLikelyAt(last)[1]?.bass?.midi).toBe(43);
  });

  it("reduces only the music heard so far", () => {
    const eventIndex = 10;
    expect(mostLikelyAt(eventIndex).at(-1)?.end).toBe(
      heardUntil(analysis, eventIndex),
    );
  });
});

describe("reductionOf, in measure 4 of Clementi's Sonatina", () => {
  it("keeps the chord tones of the left hand's line as inner voices, leaving out its passing tones", () => {
    expect(names(mostLikelyAt(last)[1]?.upper ?? [])).toEqual([50, 55, 74]);
  });
});

describe("reductionOf, under an Alberti bass", () => {
  const events = [
    ...["C3", "G3", "E3", "G3", "C3", "G3", "E3", "G3"].map((name, index) => ({
      at: index / 8,
      notes: [
        { name, length: 1 / 8, hand: "LeftHand" as const },
        ...(index === 0 ? [{ name: "C5", length: 1 }] : []),
      ],
    })),
    { at: 1, notes: [{ name: "C5", length: 1 / 4 }] },
  ];
  const observations = observe(stepsOf(events));
  const alberti = toAnalysis(
    { title: "", composer: "", excerpt: "", musicXml: "" },
    observations,
    analyse(observations),
  );
  const eventIndex = alberti.events.length - 1;
  const sonorities = reductionOf(
    alberti,
    eventIndex,
    interpretationsAt(alberti, eventIndex)[0]?.memberIds ?? new Set(),
  );

  it("hears the figure's other notes as inner voices filling in the chord over its bass", () => {
    expect([
      sonorities[0]?.bass?.midi,
      ...names(sonorities[0]?.upper ?? []),
    ]).toEqual([48, 52, 55, 72]);
  });
});
