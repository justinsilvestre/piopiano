import { describe, expect, it } from "vitest";
import { NO_BASS_PARTINGS } from "../bass/bass-parting-figures";
import { summedAgreedFigures } from "../readings/agreed-readings";
import { summed } from "../readings/agreement-totals";
import { summedCopyYields } from "../readings/copy-yield";
import { summedMusicBlanks } from "../readings/moment-readings";
import { summedMomentFigures } from "../readings/moments-by-agreement";
import { summedSplits } from "../readings/never-offered-split";
import { summedTimings } from "../readings/offer-timing";
import { summedRetentions } from "../readings/reading-retention";
import {
  isCounted,
  type PieceResult,
  summaryMarkdown,
  totalsMarkdown,
} from "./agreement-summary";

const figures = (expert: string, fit: number) => ({
  expert,
  labels: 1,
  totals: summed([]),
  retentions: summedRetentions([]),
  alignment: { fit, shifted: 0.1 },
});

const piece = (name: string, fit = 0.4): PieceResult => ({
  name,
  kind: "Sonatas",
  events: 10,
  lastMeasure: undefined,
  experts: [figures("A", fit), figures("B", 0.4)],
  between: undefined,
  differences: undefined,
  agreed: summedAgreedFigures([]),
  followed: summedAgreedFigures([]),
  timings: { key: summedTimings([]), chord: summedTimings([]) },
  moments: summedMomentFigures([]),
  copies: summedCopyYields([]),
  blanks: summedMusicBlanks([]),
  partingPlaces: [],
  neverOffered: summedSplits([]),
  bassPartings: NO_BASS_PARTINGS,
  bassPartingPlaces: [],
  ideas: [],
  cadences: {
    minutes: 1,
    references: [],
    differences: [],
    falseAtTheTime: [],
    falseInHindsight: [],
    derivations: [],
  },
  phrases: {
    expert: undefined,
    minutes: 1,
    references: [],
    falseInHindsight: [],
    levels: [],
    bestLevel: 2,
    triples: undefined,
  },
  pedals: { minutes: 1, references: [], falseInHindsight: [] },
  segmentation: [],
  restsOn: {},
  measures: [],
});

describe("isCounted", () => {
  it("counts a piece whose analyses line up with the score", () => {
    expect(isCounted(piece("one"))).toBe(true);
  });

  it("leaves out a piece with an analysis that does not", () => {
    expect(isCounted(piece("one", 0.1))).toBe(false);
  });
});

describe("summaryMarkdown", () => {
  it("gives where the preferred chords change a section of its own", () => {
    expect(summaryMarkdown("Title", [piece("one")], [])).toContain(
      "### Where the preferred chords change, against each expert",
    );
  });

  it("gives the experts' pedal points a section of their own", () => {
    expect(summaryMarkdown("Title", [piece("one")], [])).toContain(
      "## Pedal points",
    );
  });

  it("gives the experts' phrases a section of their own", () => {
    expect(summaryMarkdown("Title", [piece("one")], [])).toContain(
      "## Phrases, as one expert marks them",
    );
  });

  it("gives each expert of a kind a row", () => {
    expect(summaryMarkdown("Title", [piece("one")], [])).toContain(
      "| Sonatas · B |",
    );
  });

  it("asks whether the experts' reading is offered before giving the preferred reading", () => {
    const summary = summaryMarkdown("Title", [piece("one")], []);
    expect(
      summary.indexOf("among those the engine offers") <
        summary.indexOf("The preferred reading, one of those offered"),
    ).toBe(true);
  });

  it("names the piece contributing the most to each parting by kind", () => {
    expect(summaryMarkdown("Title", [piece("one")], [])).toContain(
      "Most from one piece",
    );
  });

  it("lists a piece left out of the totals with why", () => {
    expect(
      summaryMarkdown("Title", [], [{ name: "two", reason: "no score" }]),
    ).toContain("- two: no score");
  });

  it("lists a piece whose analysis does not line up", () => {
    expect(summaryMarkdown("Title", [piece("one", 0.1)], [])).toContain(
      "- one: an analysis does not clearly line up",
    );
  });
});

describe("totalsMarkdown", () => {
  it("gives the totals by kind", () => {
    expect(totalsMarkdown("Title", [piece("one")], [])).toContain(
      "| Sonatas · B |",
    );
  });

  it("gives no figures by piece", () => {
    expect(totalsMarkdown("Title", [piece("one")], [])).not.toContain(
      "## By piece",
    );
  });

  it("counts the places where the engine parts from the experts' reading", () => {
    expect(totalsMarkdown("Title", [piece("one")], [])).toContain(
      "| Sonatas | Chord | Dropped |",
    );
  });

  it("names no piece contributing the most to a parting", () => {
    expect(totalsMarkdown("Title", [piece("one")], [])).not.toContain(
      "Most from one piece",
    );
  });
});
