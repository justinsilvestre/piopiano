import { describe, expect, it } from "vitest";
import {
  type Hypothesis,
  rankingsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { isBassReading } from "#state/page/harmonicAnalysis/bassNotes.ts";
import { allRowsOf } from "#state/page/harmonicAnalysis/rowsForTest.ts";
import {
  type Bar,
  eventLeftOf,
  groupLabelFormsOf,
  labelFormsFor,
  lanes,
  leftOf,
} from "#state/page/harmonicAnalysis/timeline.ts";

const lastEvent = analysis.events.length - 1;

function bar(
  eventIndex: number,
  id: string,
  chosenId?: string,
): Bar | undefined {
  return lanes(
    analysis,
    eventIndex,
    chosenId,
    allRowsOf(analysis, chosenId).lanes,
  )
    .flatMap((lane) => lane.bars)
    .find((each) => each.belief.hypothesis.id === id);
}

/** Where the chords lane has no chord at all after the event. */
function chordlessAt(eventIndex: number) {
  return lanes(analysis, eventIndex, undefined, new Map()).find(
    (lane) => lane.layer === "Harmony",
  )?.chordless;
}

describe("lanes, for music where no chord is heard", () => {
  it("marks the first note before any chord is heard", () => {
    expect(chordlessAt(0)).toEqual([{ start: 0, end: 0.25 }]);
  });

  it("marks nothing once a chord covers the music heard", () => {
    expect(chordlessAt(1)).toEqual([]);
  });
});

describe("lanes", () => {
  it("ends a bar that is still going on where the music heard so far ends", () => {
    expect(bar(1, "chord-C-1")?.end).toBe(0.375);
  });

  it("puts the likelier of two overlapping hypotheses in the higher row", () => {
    expect([
      bar(lastEvent, "key-G")?.row,
      bar(lastEvent, "key-C-on")?.row,
    ]).toEqual([0, 1]);
  });

  it("says which of two rivals leads", () => {
    expect([
      bar(lastEvent, "key-G")?.leads,
      bar(lastEvent, "key-C-on")?.leads,
    ]).toEqual([true, false]);
  });

  it("marks the hypotheses the current event revised", () => {
    expect(bar(3, "chord-Am-1")?.change).toBe("Weakening");
  });

  it("leaves a hypothesis the current event did not touch unmarked", () => {
    expect(bar(4, "key-C")?.change).toBeUndefined();
  });

  it("keeps a hypothesis at the event that sets it aside", () => {
    expect(bar(3, "chord-Am-1")).toBeDefined();
  });

  it("leaves out a hypothesis from the event after it was set aside", () => {
    expect(bar(4, "chord-Am-1")).toBeUndefined();
  });

  it("puts a hypothesis below a likelier rival", () => {
    expect(bar(40, "key-G")?.row).toBe(1);
  });

  it("gives each lane the same number of rows at every event", () => {
    const rowCounts = (eventIndex: number) =>
      lanes(
        analysis,
        eventIndex,
        undefined,
        allRowsOf(analysis, undefined).lanes,
      ).map((lane) => lane.rowCount);
    expect(rowCounts(0)).toEqual(rowCounts(lastEvent));
  });

  it("gives each lane the same number of rows at every event while a reading is chosen", () => {
    const rowCounts = (eventIndex: number) =>
      lanes(
        analysis,
        eventIndex,
        "key-C-on",
        allRowsOf(analysis, "key-C-on").lanes,
      ).map((lane) => lane.rowCount);
    expect(rowCounts(0)).toEqual(rowCounts(lastEvent));
  });

  describe("in the Roman numerals lane", () => {
    it("leaves out numerals in keys the most likely interpretation does not take", () => {
      expect(bar(lastEvent, "numeral-V-8")).toBeUndefined();
    });

    it("shows the numerals in the keys of the likeliest interpretation that takes the chosen key", () => {
      expect(bar(lastEvent, "numeral-V-8", "key-C-on")).toBeDefined();
    });

    it("leaves out the numerals in keys that interpretation does not take", () => {
      expect(bar(lastEvent, "numeral-I-8", "key-C-on")).toBeUndefined();
    });

    it("leaves out numerals of chords the most likely interpretation does not take", () => {
      expect(bar(lastEvent, "numeral-IV-7")).toBeUndefined();
    });

    it("shows the numerals of the chords in the likeliest interpretation that takes the chosen chord", () => {
      expect(bar(lastEvent, "numeral-IV-7", "chord-C-7")).toBeDefined();
    });

    it("shows the chosen numeral whatever its key", () => {
      expect(bar(lastEvent, "numeral-V-8", "numeral-V-8")).toBeDefined();
    });
  });

  describe("when a hypothesis is chosen", () => {
    it("marks what it depends on as supporting it", () => {
      expect(bar(lastEvent, "key-G", "numeral-I-8")?.emphasis).toBe(
        "Supporting",
      );
    });

    it("marks its rivals", () => {
      expect(bar(lastEvent, "key-C-on", "key-G")?.emphasis).toBe("Rival");
    });

    it("sets unrelated hypotheses aside", () => {
      expect(bar(lastEvent, "phrase-1", "numeral-I-8")?.emphasis).toBe("Aside");
    });

    it("leaves every bar plain with no hypothesis chosen", () => {
      expect(
        lanes(
          analysis,
          lastEvent,
          undefined,
          allRowsOf(analysis, undefined).lanes,
        )
          .flatMap((lane) => lane.bars)
          .every((each) => each.emphasis === "Plain"),
      ).toBe(true);
    });

    it("leaves every bar plain while the chosen hypothesis is not proposed yet", () => {
      expect(bar(0, "key-C", "numeral-I-8")?.emphasis).toBe("Plain");
    });
  });
});

describe("lanes, for an analysis that ranks its hypotheses", () => {
  const ranked = engineClementiSonatina();
  const last = ranked.events.length - 1;
  const firstOnBestPath = rankingsAt(ranked, last)?.Harmony?.best[0]?.id ?? "";
  const rankedBar = (id: string) =>
    lanes(ranked, last, undefined, allRowsOf(ranked, undefined).lanes)
      .flatMap((lane) => lane.bars)
      .find((each) => each.belief.hypothesis.id === id);

  it("shows only readings of the bass in the voices lane", () => {
    const voices = lanes(
      ranked,
      last,
      undefined,
      allRowsOf(ranked, undefined).lanes,
    ).find((lane) => lane.layer === "Voice");
    expect(
      voices?.bars.every((bar) => isBassReading(bar.belief.hypothesis)),
    ).toBe(true);
  });

  it("puts the hypothesis on the best path in the top row, above a rival that fits its pattern better", () => {
    expect(rankedBar(firstOnBestPath)?.row).toBe(0);
  });

  it("lets only one of two rivals that fit their patterns equally well lead", () => {
    const leadsAt1 = (id: string) =>
      lanes(ranked, 1, undefined, allRowsOf(ranked, undefined).lanes)
        .flatMap((lane) => lane.bars)
        .find((each) => each.belief.hypothesis.id === id)?.leads;
    expect([leadsAt1("key:0:C"), leadsAt1("key:0:Am")]).toContain(false);
  });

  // This works out the lanes at every event of the passage twice: once for the rows kept, once for the bars at each event.
  it("gives the Roman numerals lane only the rows its bars ever need", () => {
    const rowsKept = allRowsOf(ranked, undefined).lanes;
    const numeralsAt = (eventIndex: number) =>
      lanes(ranked, eventIndex, undefined, rowsKept).find(
        (lane) => lane.layer === "Function",
      );
    const needed = Math.max(
      ...ranked.events.map((_, eventIndex) =>
        Math.max(
          1,
          ...(numeralsAt(eventIndex)?.bars ?? []).map((bar) => bar.row + 1),
        ),
      ),
    );
    expect(numeralsAt(0)?.rowCount).toBe(needed);
  }, 20_000);
});

describe("lanes, for a chord heard from an earlier beat in Clementi's Sonatina", () => {
  const engineAnalysis = engineClementiSonatina();
  const chordBarsAt = (eventIndex: number) =>
    lanes(engineAnalysis, eventIndex, undefined, new Map()).find(
      (lane) => lane.layer === "Harmony",
    )?.bars ?? [];
  const tailAt = (eventIndex: number) =>
    chordBarsAt(eventIndex).find(
      ({ belief }) => belief.hypothesis.label === "F♯ø7/C",
    );

  it("joins it to the bar of the chord it is offered behind", () => {
    expect(tailAt(36)?.joinedTo).toEqual(["chord:35:F♯ø7"]);
  });

  it("names it as the chord it may begin, over its own bass", () => {
    expect(tailAt(36)?.tail?.labelForms[0]).toBe("F♯ø7/C");
  });

  it("says where that chord may already begin and how likely that is", () => {
    expect(tailAt(36)?.tail?.sentence).toBe(
      "F♯ø7/C may already begin here, on beat 3 of measure 6. The notes here form a half-diminished seventh chord on F♯, over a bass that moves through C and F♯. From this stronger beat on, every note belongs to this chord or resolves into it, unless it is a bass note held beneath it. Less likely.",
    );
  });

  it("joins no other bar of the row to another", () => {
    expect(
      chordBarsAt(36).filter(
        (each) =>
          each.joinedTo !== undefined &&
          each.belief.hypothesis.label !== "F♯ø7/C",
      ),
    ).toEqual([]);
  });
});

describe("lanes, for a chord offered behind the chord heard in Clementi's Sonatina", () => {
  const engineAnalysis = engineClementiSonatina();
  const barNamed = (eventIndex: number, layer: string, label: string) =>
    lanes(engineAnalysis, eventIndex, undefined, new Map())
      .find((lane) => lane.layer === layer)
      ?.bars.find(({ belief }) => belief.hypothesis.label === label);

  it("draws the chord as offered behind", () => {
    expect(barNamed(16, "Harmony", "B°")?.isBehind).toBe(true);
  });

  it("draws the chord's numeral as offered behind", () => {
    expect(barNamed(16, "Function", "C: vii°")?.isBehind).toBe(true);
  });

  it("draws the chord heard as not offered behind", () => {
    expect(barNamed(16, "Harmony", "C")?.isBehind).toBeUndefined();
  });

  it("draws a chord heard from an earlier beat as a tail rather than as offered behind", () => {
    expect(barNamed(36, "Harmony", "F♯ø7/C")?.isBehind).toBeUndefined();
  });

  it("draws the numerals of the chords offered behind Am/C in the order of their chords", () => {
    const end = engineAnalysis.events.length - 1;
    const rowOf = (id: string) =>
      lanes(engineAnalysis, end, undefined, new Map())
        .flatMap((lane) => lane.bars)
        .find(({ belief }) => belief.hypothesis.id === id)?.row ?? -1;
    const copies = ["loneLine:F", "setAside:F♯°", "loneLine:C"].map(
      (copy) => `chord:39-41:Am:behind:${copy}`,
    );
    const chordOrder = [...copies].sort(
      (one, other) => rowOf(one) - rowOf(other),
    );
    const numeralOrder = [...copies].sort(
      (one, other) => rowOf(`numeral:${one}:C`) - rowOf(`numeral:${other}:C`),
    );
    expect(numeralOrder).toEqual(chordOrder);
  });
});

describe("lanes, for a tonicization in Clementi's Sonatina", () => {
  const engineAnalysis = engineClementiSonatina();
  const keyBarsAt = (eventIndex: number) =>
    lanes(engineAnalysis, eventIndex, undefined, new Map()).find(
      (lane) => lane.layer === "Key",
    )?.bars ?? [];
  const keyAt = (eventIndex: number) =>
    keyBarsAt(eventIndex).find(
      ({ belief }) => belief.hypothesis.label === "C major",
    );
  const tabAt = (eventIndex: number) =>
    keyBarsAt(eventIndex).find(
      ({ belief }) =>
        belief.hypothesis.id === "tonicization:numeral:chord:35-37:F♯ø7:C",
    );

  it("joins it to the bar of its key", () => {
    expect(tabAt(38)?.joinedTo).toEqual([keyAt(38)?.belief.hypothesis.id]);
  });

  it("draws it in the row right beneath that bar", () => {
    expect((tabAt(38)?.row ?? 0) - (keyAt(38)?.row ?? 0)).toBe(1);
  });

  it("names it for the chord it tonicizes", () => {
    expect(tabAt(38)?.tab?.labelForms).toEqual([
      "tonicization of V (G major)",
      "tonicization of V",
      "V",
    ]);
  });

  it("never names it in the heavier type of the preferred key", () => {
    expect(keyBarsAt(38).filter((bar) => bar.tab && bar.leads)).toEqual([]);
  });

  it("draws its edge solid once the chord it tonicizes has arrived", () => {
    expect(tabAt(38)?.tab?.isAwaitingGoal).toBe(false);
  });

  it("draws its edge dashed while the chord it tonicizes has yet to arrive", () => {
    expect(
      keyBarsAt(35).find(
        ({ belief }) =>
          belief.hypothesis.id === "tonicization:numeral:chord:35:F♯ø7:C",
      )?.tab?.isAwaitingGoal,
    ).toBe(true);
  });

  it("draws the same tonicization heard from an applied chord a beat earlier as a mark on its tab", () => {
    expect(
      keyBarsAt(35)
        .find(
          ({ belief }) =>
            belief.hypothesis.id === "tonicization:numeral:chord:35:F♯ø7:C",
        )
        ?.marks?.map(({ sentence }) => sentence),
    ).toEqual([
      "This tonicization of V may begin here instead, at measure 6, beat 3. Less likely.",
    ]);
  });

  it("lies above a key less likely than its own", () => {
    const rival = keyBarsAt(44).find(
      ({ belief }) => belief.hypothesis.label === "G major",
    );
    const tabRows = keyBarsAt(44).flatMap((bar) => (bar.tab ? [bar.row] : []));
    expect((rival?.row ?? 0) > Math.max(...tabRows)).toBe(true);
  });
});

describe("groupLabelFormsOf", () => {
  it("says what the group holds, then shortens to the number of readings", () => {
    expect(groupLabelFormsOf(6)).toEqual([
      "6 other readings of these notes",
      "6 others",
      "6",
    ]);
  });
});

describe("labelFormsFor", () => {
  const onF: Hypothesis = {
    id: "",
    layer: "Voice",
    label: "Bass: F",
    shortLabel: "F",
    claim: "",
  };

  it("gives every form that fits, the longest first", () => {
    expect(labelFormsFor(onF, 60)).toEqual(["Bass: F", "F"]);
  });

  it("gives only the shorter forms where the full label would not fit", () => {
    expect(labelFormsFor(onF, 20)).toEqual(["F"]);
  });

  it("gives no form where none fits", () => {
    expect(labelFormsFor({ ...onF, shortLabel: undefined }, 20)).toEqual([]);
  });

  it("keeps a numeral's key in every form where the key is to be kept", () => {
    expect(
      labelFormsFor(
        { id: "", layer: "Function", label: "E♭m: It⁺⁶", claim: "" },
        200,
        true,
      ),
    ).toEqual(["E♭m: It⁺⁶", "E♭m:It⁺⁶"]);
  });

  it("gives a note's role its shortest form even where none fits", () => {
    expect(
      labelFormsFor(
        {
          ...onF,
          layer: "Melody",
          label: "Sus (consonant)",
          shortLabel: undefined,
        },
        4,
      ),
    ).toEqual(["Sus"]);
  });
});

describe("lanes, as to the room for labels", () => {
  it("lets a label run on to the next bar of its row", () => {
    expect(bar(lastEvent, "chord-C-1")?.roomEnd).toBe(
      bar(lastEvent, "chord-G-4")?.start,
    );
  });

  it("lets the label of a row's last bar run on to the end of the passage", () => {
    expect(bar(lastEvent, "key-G")?.roomEnd).toBe(analysis.length);
  });
});

describe("leftOf", () => {
  const placement = {
    lefts: analysis.events.map((_, index) => index * 10),
    width: 1000,
  };

  it("gives the position of the step heard at a time", () => {
    expect(leftOf(analysis, placement, 1)).toBe(50);
  });

  it("gives the right edge for the end of the passage", () => {
    expect(leftOf(analysis, placement, analysis.length)).toBe(1000);
  });

  describe("in an analysis that ends with the end of the music", () => {
    const engine = engineClementiSonatina();
    const lastNote = engine.events.length - 2;
    const steps = {
      lefts: engine.events.slice(0, -1).map((_, index) => index * 10),
      width: 1000,
    };

    it("gives the right edge for the end of the passage", () => {
      expect(leftOf(engine, steps, engine.length)).toBe(1000);
    });

    it("gives the right edge for a time after the last note begins", () => {
      const lastOnset = engine.events[lastNote]?.onset ?? 0;
      expect(leftOf(engine, steps, (lastOnset + engine.length) / 2)).toBe(1000);
    });

    it("puts the end's dot past the last note", () => {
      expect(eventLeftOf(engine, steps, lastNote + 1)).toBe(1000);
    });

    it("puts a note's dot at its step", () => {
      expect(eventLeftOf(engine, steps, lastNote)).toBe(lastNote * 10);
    });

    it("gives the last note's step for the time it begins", () => {
      const lastOnset = engine.events[lastNote]?.onset ?? 0;
      expect(leftOf(engine, steps, lastOnset)).toBe(lastNote * 10);
    });
  });
});
