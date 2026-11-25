import { describe, expect, it } from "vitest";
import {
  hypothesesOf,
  type Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { beliefIn, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  behindForTest,
  chordForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import {
  asEmerging,
  describedOf,
  isShowing,
  toAnalysis,
} from "#state/harmonicAnalysis/engine/output/toAnalysis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const passage = { title: "", composer: "", excerpt: "", musicXml: "" };

/** The engine's analysis of a melody in quarter notes, as the screen shows it. */
function analysisOf(...names: readonly string[]) {
  const observations = observe(stepsOf(melody(...names)));
  return toAnalysis(passage, observations, analyse(observations));
}

const beliefAfter = (id: string, ...names: readonly string[]) =>
  beliefIn(analysisOf(...names), id, 3);

describe("toAnalysis", () => {
  it("gives a hypothesis the fit the engine states", () => {
    expect(beliefAfter("chord:0:C", "C5", "E5", "D5", "C5")?.fit).toBeCloseTo(
      2 / 3,
    );
  });

  it("confirms a passing tone once the note after it is heard", () => {
    expect(beliefAfter("melody:2:Passing", "C5", "E5", "D5", "C5")?.fit).toBe(
      1,
    );
  });

  it("rules out a hypothesis whose definition the notes can no longer meet", () => {
    expect(
      beliefAfter("melody:2:Passing", "C5", "E5", "D5", "G5")?.standing,
    ).toBe("RuledOut");
  });

  it("finds a hypothesis on the best path of its layer as likely as any", () => {
    expect(beliefAfter("key:0:C", "C5", "E5", "D5", "C5")?.likelihood).toBe(1);
  });

  it("gives no likelihood to a hypothesis the notes rule out", () => {
    expect(
      beliefAfter("melody:2:Passing", "C5", "E5", "D5", "G5")?.likelihood,
    ).toBe(0);
  });

  it("says how far behind the best path a hypothesis of a ranked layer may fall", () => {
    expect(
      analysisOf("C5", "E5", "D5", "C5").events[3]?.rankings?.Key?.margin,
    ).toBe(8);
  });

  it("says that a condition still waiting to be met is not met yet", () => {
    const waiting = analysisOf("C5", "E5", "G5", "E5", "G4", "B4", "D5", "B4")
      .events.flatMap((event) => event.revisions)
      .flatMap((revision) => revision.evidence)
      .filter((each) => each.kind === "Condition" && each.isPending === true);
    expect(waiting.length).toBeGreaterThan(0);
  });

  it("measures spans in whole notes", () => {
    const belief = beliefsAt(analysisOf("C5", "E5", "D5", "C5"), 3).find(
      (each) => each.hypothesis.id === "melody:2:Passing",
    );
    expect(belief?.span).toEqual({ start: 0.5, end: 0.75 });
  });

  it("describes what begins at each event", () => {
    expect(analysisOf("C5", "E5").events[1]?.heard).toBe(
      "E in the right hand, a third above the C.",
    );
  });

  it("names a reading of the bass as the bass, after its note", () => {
    const labels = hypothesesOf(analysisOf("C5", "E5"))
      .filter((each) => each.pattern?.id === "bass")
      .map((each) => each.label);
    expect(labels).toContain("Bass: C");
  });

  it("gives a Roman numeral its numeral without the key as a label for a narrow bar", () => {
    const numeral = hypothesesOf(analysisOf("C5", "E5")).find(
      (each) => each.label === "C: I",
    );
    expect(numeral?.shortLabel).toBe("I");
  });

  it("gives a held harmony its numeral without the key as a label for a narrow bar", () => {
    const observations = observe(
      stepsOf(
        chords(
          ["C3", "E4", "G4", "C5"],
          ["D3", "F4", "A4", "D5"],
          ["E3", "G4", "C5", "E5"],
          ["F3", "A4", "C5", "F5"],
          ["G3", "B4", "D5", "G5"],
        ),
      ),
    );
    const held = hypothesesOf(
      toAnalysis(passage, observations, analyse(observations)),
    ).find((each) => each.label === "C: I held");
    expect(held?.shortLabel).toBe("I held");
  });

  it("names the pattern each hypothesis is an instance of", () => {
    const hypothesis = hypothesesOf(analysisOf("C5", "E5")).find(
      (each) => each.id === "chord:0:C",
    );
    expect(hypothesis?.pattern?.id).toBe("triad-Major");
  });
});

describe("toAnalysis, on the opening of Clementi's Sonatina", () => {
  it("shows a progression of harmonic functions in the row of the Roman numerals", () => {
    const layers = hypothesesOf(engineClementiSonatina())
      .filter((each) => each.pattern?.id.startsWith("tonic-"))
      .map((each) => each.layer);
    expect(new Set(layers)).toEqual(new Set(["Function"]));
  });

  it("shows the groups of phrases closed by a cadence in a row of their own", () => {
    const layers = hypothesesOf(engineClementiSonatina())
      .filter((each) => each.pattern?.id === "cadenced-group")
      .map((each) => each.layer);
    expect(new Set(layers)).toEqual(new Set(["Group"]));
  });
});

describe("toAnalysis, for chords offered behind the likelier chord in Clementi's Sonatina", () => {
  const claimOf = (id: string) =>
    hypothesesOf(engineClementiSonatina()).find((each) => each.id === id)
      ?.claim;

  it("says a chord a lone line implies is one the beat's first note could belong to", () => {
    expect(claimOf("behind:F:0")).toBe(
      "The notes here form an F-major triad, with C in the bass. Only one note is struck at the start of the beat, and this chord is one that note could belong to.",
    );
  });

  it("says a chord a lone leading tone implies is one that note could belong to, beside a bass held on", () => {
    expect(claimOf("behind:B°:16")).toBe(
      "The notes here form a diminished triad on B, over a held C. Only the leading tone is struck at the start of the beat, and this chord, which leads to the tonic as the dominant does, is one that note could belong to.",
    );
  });

  it("says a chord under accented dissonances is the one they move into by step", () => {
    expect(claimOf("behind:F:12")).toBe(
      "The notes here form an F-major triad, with C in the bass. At the start of the beat only the bass belongs to this chord, and the notes above it move by step into it.",
    );
  });
});

describe("toAnalysis, for ii⁶ offered behind IV over F and A in C major", () => {
  it("says a chord of the same notes on another root does the same job in the key", () => {
    const observations = observe(
      stepsOf(
        chords(
          ["C3", "E4", "G4", "C5"],
          ["F3", "F4", "A4"],
          ["G2", "D4", "G4", "B4"],
          ["C3", "E4", "G4", "C5"],
        ),
      ),
    );
    const claim = hypothesesOf(
      toAnalysis(passage, observations, analyse(observations)),
    ).find((each) => each.id === "behind:Dm:1")?.claim;
    expect(claim).toBe(
      "The notes here form a D-minor triad, with F in the bass. The same notes can be heard as this chord or as the likelier one, and the two chords do the same job in the key.",
    );
  });
});

describe("asEmerging", () => {
  const recovery: Revision = {
    hypothesisId: "closing-section:4:9",
    kind: "Recovery",
    evidence: [],
  };

  it("tells a revision of a hypothesis first shown at the event as its emergence", () => {
    expect(
      asEmerging([recovery], new Set([recovery.hypothesisId]))[0]?.kind,
    ).toBe("Emergence");
  });

  it("leaves the revision of a hypothesis shown before as it is", () => {
    expect(asEmerging([recovery], new Set())[0]?.kind).toBe("Recovery");
  });
});

describe("isShowing", () => {
  it("shows a hypothesis taken up again after it was set aside", () => {
    expect(isShowing({ kind: "Recovered" })).toBe(true);
  });

  it("does not show a hypothesis as it is set aside", () => {
    expect(isShowing({ kind: "Outranked" })).toBe(false);
  });
});

describe("toAnalysis, where two phrases are compared by their cadences", () => {
  const conditions = engineClementiSonatina()
    .events.flatMap((event) => event.revisions)
    .flatMap((revision) => revision.evidence)
    .flatMap((each) => (each.kind === "Condition" ? [each.condition] : []))
    .filter((condition) => condition.startsWith("The first phrase ends with"));

  it("names each cadence as it reads within the sentence", () => {
    expect(
      conditions.filter(
        (condition) =>
          !/ends with an? [a-z].*, the second with an? [a-z]/.test(condition),
      ),
    ).toEqual([]);
  });

  it("finds such comparisons in the passage", () => {
    expect(conditions.length).toBeGreaterThan(0);
  });
});

/** A passage whose left hand plays C, strikes the same C again, drops an octave to another C, and then moves to G. */
describe("toAnalysis, where the bass stays on a note", () => {
  const leftHand = ["C3", "C3", "C2", "G1"];
  const observations = observe(
    stepsOf(
      ["C5", "E5", "G5", "D5"].map((name, index) => ({
        at: index / 4,
        notes: [
          { name, length: 0.25 },
          {
            name: leftHand[index] ?? "C3",
            length: 0.25,
            hand: "LeftHand" as const,
          },
        ],
      })),
    ),
  );
  const analysis = toAnalysis(passage, observations, analyse(observations));
  const basses = hypothesesOf(analysis).filter(
    (each) => each.pattern?.id === "bass",
  );
  const [onC] = basses;
  const revisedAt = (eventIndex: number) =>
    (analysis.events[eventIndex]?.revisions ?? []).map(
      (revision) => revision.hypothesisId,
    );

  it("gives the bass one reading for as long as it stays on the note", () => {
    expect(basses.map((each) => each.label)).toEqual(["Bass: C", "Bass: G"]);
  });

  it("records no change to the bass when its note is struck again", () => {
    expect(revisedAt(1)).not.toContain(onC?.id);
  });

  it("records no change to the bass when it moves to the same note in another octave", () => {
    expect(revisedAt(2)).not.toContain(onC?.id);
  });

  it("ends the reading where another note takes over", () => {
    expect(beliefIn(analysis, onC?.id ?? "", 3)?.span).toEqual({
      start: 0,
      end: 0.75,
    });
  });

  it("gives the reading every note the bass struck", () => {
    expect(onC?.noteIds).toHaveLength(3);
  });

  it("ranks the reading as one stretch of the best path", () => {
    const best = analysis.events[3]?.rankings?.Voice?.best ?? [];
    expect(best.map((segment) => [segment.from, segment.to])).toEqual([
      [0, 3],
      [3, 4],
    ]);
  });

  it("gives the bass the note alone as a label for a narrow bar", () => {
    expect(onC?.shortLabel).toBe("C");
  });

  it("names the bass in its sentence as its bar does, without the octave", () => {
    expect(onC?.claim).toBe(
      "C is the bass note from here until another note takes over.",
    );
  });
});

describe("describedOf, for a chord offered behind another over a bass that moves", () => {
  const observations = observe(
    stepsOf(
      ["C3", "D3", "F3", "B2"].map((name, index) => ({
        at: index / 4,
        notes: [{ name, length: 0.25, hand: "LeftHand" as const }],
      })),
    ),
  );
  const basses = [0, 1, 2, 3].map((index) => ({
    from: index,
    noteId: index,
    member: 0,
    realNoteId: index,
  }));
  const copy = {
    ...chordForTest("chord:0:G7:behind", [0, 4]),
    label: "G7",
    claim:
      "The notes here form a major-minor seventh chord on G, over a held C.",
    chord: chord("G", "DominantSeventh"),
    basses,
    behind: behindForTest("chord:0:C", "oldChordThroughLeap"),
  };

  it("names each note the bass moves through, not only the first", () => {
    expect(describedOf(observations, copy).claim).toMatch(
      /^The notes here form a major-minor seventh chord on G, over a bass that moves through C, D, F and B\. /,
    );
  });

  it("names a longer line of the bass by its first note", () => {
    const longer = {
      ...copy,
      basses: [...basses, { from: 4, noteId: 0, member: 0, realNoteId: 0 }],
      end: 5,
    };
    expect(describedOf(observations, longer).claim).toMatch(
      /^The notes here form a major-minor seventh chord on G, over a bass that begins on C and moves on\. /,
    );
  });
});
