import { describe, expect, it } from "vitest";
import type { SummaryCadence } from "../runs/summary-piece";
import { cadenceChangesOf } from "./cadence-changes";

const cadence = (more: Partial<SummaryCadence> = {}): SummaryCadence => ({
  kind: "PAC",
  agreement: "Both",
  expert: "DCML",
  source: "Labelled",
  where: "m8 b1",
  key: "C major",
  atTheTime: "Named",
  hindsight: "Named",
  ...more,
});

describe("cadenceChangesOf", () => {
  it("finds no change where the cadence stands alike in both runs", () => {
    expect(cadenceChangesOf([cadence()], [cadence()])).toEqual([]);
  });

  it("calls a cadence named before and set aside after lost", () => {
    expect(
      cadenceChangesOf([cadence()], [cadence({ hindsight: "SetAside" })])[0]
        ?.change,
    ).toBe("Lost");
  });

  it("gives the conditions the cadence fails after", () => {
    expect(
      cadenceChangesOf(
        [cadence()],
        [cadence({ hindsight: "SetAside", unmet: ["It ends a phrase."] })],
      )[0]?.unmet,
    ).toEqual(["It ends a phrase."]);
  });

  it("matches no cadence at another place", () => {
    expect(
      cadenceChangesOf(
        [cadence()],
        [cadence({ where: "m9 b1", hindsight: "SetAside" })],
      ),
    ).toEqual([]);
  });

  describe("where both experts give the cadence", () => {
    const other = { expert: "DT", source: "Derived", kind: "IAC" } as const;

    it("makes one place of the two experts' cadences that changed alike", () => {
      expect(
        cadenceChangesOf(
          [cadence(), cadence(other)],
          [
            cadence({ hindsight: "SetAside" }),
            cadence({ ...other, hindsight: "SetAside" }),
          ],
        )[0]?.experts,
      ).toEqual(["DCML", "DT"]);
    });

    it("joins cadences within a beat of each other", () => {
      const near = { ...other, where: "m8 b2", onset: 7.25, beat: 0.25 };
      expect(
        cadenceChangesOf(
          [cadence({ onset: 7, beat: 0.25 }), cadence(near)],
          [
            cadence({ onset: 7, beat: 0.25, hindsight: "SetAside" }),
            cadence({ ...near, hindsight: "SetAside" }),
          ],
        ),
      ).toHaveLength(1);
    });

    it("keeps apart cadences that changed differently", () => {
      expect(
        cadenceChangesOf(
          [cadence(), cadence(other)],
          [
            cadence({ hindsight: "SetAside" }),
            cadence({ ...other, hindsight: "Preferred" }),
          ],
        ),
      ).toHaveLength(2);
    });
  });
});
