import { describe, expect, it } from "vitest";
import type { SummaryCadence, SummaryPiece } from "../runs/summary-piece";
import { verdictLine, verdictSection } from "./change-verdict";

const cadence = (more: Partial<SummaryCadence> = {}): SummaryCadence => ({
  kind: "PAC",
  agreement: "Both",
  expert: "DCML",
  source: "Labelled",
  where: "m8 b1",
  key: "C major",
  atTheTime: "Named",
  hindsight: "Named",
  onset: 7,
  measureLength: 1,
  beat: 0.25,
  unmet: [],
  ...more,
});

const piece = (more: Partial<SummaryCadence> = {}): SummaryPiece => ({
  name: "Mozart K1/1",
  kind: "Mozart sonata movements",
  experts: [{ expert: "DCML" }, { expert: "DT" }],
  partingPlaces: [],
  cadences: { references: [cadence(more)] },
  restsOn: { Cadence: ["Numeral"], Numeral: ["Chord", "Key"] },
  measures: [{ measure: 8, start: 7, length: 1, beat: 0.25 }],
});

const verdict = (before: SummaryPiece, after: SummaryPiece) =>
  verdictSection(
    "Full",
    {
      before: { name: "before.json", pieces: [before] },
      after: { name: "after.json", pieces: [after] },
    },
    "Chord",
  );

const lostAfter = piece({ atTheTime: "SetAside", hindsight: "SetAside" });

describe("verdictSection", () => {
  it("counts a lost shared cadence among the losses", () => {
    expect(verdict(piece(), lostAfter)).toContain("| **Losses** | 1 | 0 |");
  });

  it("lists the loss with the layer it is in and its grounds", () => {
    expect(verdict(piece(), lostAfter)).toContain(
      "- **Mozart K1/1**, cadence, m8 b1: the experts' PAC in C major (DCML), lost, in another layer. Grounds: unchanged.",
    );
  });

  it("counts a strengthened shared cadence among the gains", () => {
    expect(verdict(piece(), piece({ hindsight: "Preferred" }))).toContain(
      "| **Gains** | 1 | 0 |",
    );
  });
});

describe("verdictLine", () => {
  it("clears the bar where gains are three times the losses in places and whole notes", () => {
    expect(
      verdictLine({ places: 9, wholeNotes: 3 }, { places: 3, wholeNotes: 1 }),
    ).toContain("clear the 3× bar");
  });

  it("falls short where the whole notes are under the bar", () => {
    expect(
      verdictLine({ places: 9, wholeNotes: 2 }, { places: 3, wholeNotes: 1 }),
    ).toContain("do not clear");
  });

  it("weighs places alone where the losses have no length", () => {
    expect(
      verdictLine({ places: 3, wholeNotes: 1 }, { places: 1, wholeNotes: 0 }),
    ).toContain("clear the 3× bar");
  });
});
