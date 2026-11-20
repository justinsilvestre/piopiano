import { describe, expect, it } from "vitest";
import { placeChangesReport } from "./place-changes-report";
import type { SummaryCadence, SummaryPiece } from "./summary-piece";

const cadence = (more: Partial<SummaryCadence> = {}): SummaryCadence => ({
  kind: "PAC",
  agreement: "Both",
  expert: "DCML",
  source: "Labelled",
  where: "m8 b1",
  key: "C major",
  atTheTime: "NeverNamed",
  hindsight: "NeverNamed",
  onset: 7,
  measureLength: 1,
  beat: 0.25,
  unmet: [],
  ...more,
});

const piece = (more: Partial<SummaryPiece> = {}): SummaryPiece => ({
  name: "Mozart K1/1",
  kind: "Mozart sonata movements",
  experts: [{ expert: "DCML" }, { expert: "DT" }],
  partingPlaces: [],
  cadences: { references: [cadence()] },
  restsOn: { Cadence: ["Numeral"], Numeral: ["Chord", "Key"] },
  measures: [{ measure: 8, start: 7, length: 1, beat: 0.25 }],
  ...more,
});

const droppedAfter = piece({
  cadences: {
    references: [
      cadence({
        atTheTime: "Named",
        hindsight: "SetAside",
        unmet: ["It is the harmonic goal of a likely phrase."],
      }),
    ],
  },
});

const report = (before: SummaryPiece, after: SummaryPiece) =>
  placeChangesReport(
    { name: "before.json", pieces: [before] },
    { name: "after.json", pieces: [after] },
    { permitted: undefined, lostIn: "" },
  );

describe("placeChangesReport", () => {
  it("lists a cadence offered at the time only apart from the losses", () => {
    expect(report(piece(), droppedAfter)).toContain(
      "### Offered at the time only\n\n- **Mozart K1/1**, cadence, m8 b1",
    );
  });

  it("gives no Lost list where nothing offered in hindsight was lost", () => {
    expect(report(piece(), droppedAfter)).not.toContain("### Lost");
  });

  it("tallies the conditions the lost cadences fail", () => {
    expect(
      report(
        piece({ cadences: { references: [cadence({ hindsight: "Named" })] } }),
        droppedAfter,
      ),
    ).toContain("| It is the harmonic goal of a likely phrase. | 1 | 1 |");
  });

  it("says plainly that it cannot give the grounds without the table of what rests on what", () => {
    const old = { ...piece(), restsOn: undefined };
    expect(report(old, { ...droppedAfter, restsOn: undefined })).toContain(
      "**No place's grounds**",
    );
  });

  it("prints the loops among kinds", () => {
    expect(
      report(piece({ restsOn: { Phrase: ["Phrase"] } }), droppedAfter),
    ).toContain("**Loops among kinds:** Phrase.");
  });

  it("says where a permitted loss stands in the after run", () => {
    expect(
      placeChangesReport(
        { name: "before.json", pieces: [piece()] },
        { name: "after.json", pieces: [droppedAfter] },
        {
          permitted: [
            {
              piece: "Mozart K1/1",
              layer: "Cadence",
              where: "m8 b1",
              reading: "PAC",
              lostIn: "abc1234",
              answerable: "Cadence",
              note: "",
            },
          ],
          lostIn: "",
        },
      ),
    ).toContain("still lost (offered at the time, set aside in hindsight)");
  });
});
