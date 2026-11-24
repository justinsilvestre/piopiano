import { describe, expect, it } from "vitest";
import type { SummaryCadence, SummaryPiece } from "../runs/summary-piece";
import { placeChangesReport } from "./place-changes-report";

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

const report = (
  before: SummaryPiece,
  after: SummaryPiece,
  worksOn?: "Key" | "Chord" | "Cadence",
) =>
  placeChangesReport(
    { name: "before.json", pieces: [before] },
    { name: "after.json", pieces: [after] },
    { permitted: undefined, lostIn: "", worksOn },
  );

const namedBefore = piece({
  cadences: { references: [cadence({ hindsight: "Named" })] },
});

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

  it("names the kinds that rest on each other", () => {
    const looped = { Phrase: ["Cadence"], Cadence: ["Phrase"] };
    expect(report(piece({ restsOn: looped }), droppedAfter)).toContain(
      "**Kinds that rest on each other:** Cadence ↔ Phrase.",
    );
  });

  it("names a kind that rests on its own kind apart from those", () => {
    expect(
      report(piece({ restsOn: { Phrase: ["Phrase"] } }), droppedAfter),
    ).toContain("**Kinds that rest on their own kind:** Phrase.");
  });

  it("offers for the permitted list a loss outside the layer the change works on whose grounds are unchanged", () => {
    expect(report(namedBefore, droppedAfter, "Chord")).toContain(
      '"where": "m8 b1"',
    );
  });

  it("offers no loss in the layer the change works on", () => {
    expect(report(namedBefore, droppedAfter, "Cadence")).toContain(
      "```json\n[]\n```",
    );
  });

  it("offers no loss whose grounds cannot be told", () => {
    expect(
      report(
        { ...namedBefore, restsOn: undefined },
        { ...droppedAfter, restsOn: undefined },
        "Chord",
      ),
    ).toContain("```json\n[]\n```");
  });

  it("counts the shared losses in the layer the change works on", () => {
    expect(report(namedBefore, droppedAfter, "Cadence")).toContain(
      "- In the layer the change works on (cadence), each to be traced to the rule that lost it: 1",
    );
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
          worksOn: undefined,
        },
      ),
    ).toContain("still lost (offered at the time, set aside in hindsight)");
  });
});
