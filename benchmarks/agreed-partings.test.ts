import { describe, expect, it } from "vitest";
import { addedParting, NO_PARTINGS, summedPartings } from "./agreed-partings";

describe("addedParting", () => {
  it("counts a reading offered at the time and not in hindsight as dropped", () => {
    expect(
      addedParting(NO_PARTINGS, "RankedBehind", "SetAside", 1).Dropped,
    ).toBe(1);
  });

  it("counts a reading offered neither at the time nor in hindsight as never offered", () => {
    expect(
      addedParting(NO_PARTINGS, "SetAside", "NeverOpened", 1).NeverOffered,
    ).toBe(1);
  });

  it("counts a reading offered in hindsight behind another as not preferred", () => {
    expect(
      addedParting(NO_PARTINGS, "Preferred", "RankedBehind", 1).NotPreferred,
    ).toBe(1);
  });

  it("counts a reading preferred in hindsight as preferred", () => {
    expect(
      addedParting(NO_PARTINGS, "NeverOpened", "Preferred", 1).Preferred,
    ).toBe(1);
  });

  it("counts a reading offered only in hindsight", () => {
    expect(
      addedParting(NO_PARTINGS, "NeverOpened", "RankedBehind", 1)
        .OfferedOnlyInHindsight,
    ).toBe(1);
  });

  it("does not count a reading offered at both moments as offered only in hindsight", () => {
    expect(
      addedParting(NO_PARTINGS, "RankedBehind", "Preferred", 1)
        .OfferedOnlyInHindsight,
    ).toBe(0);
  });

  it("adds the time", () => {
    expect(addedParting(NO_PARTINGS, "Preferred", "Preferred", 0.5).time).toBe(
      0.5,
    );
  });
});

describe("summedPartings", () => {
  it("adds each figure", () => {
    const one = addedParting(NO_PARTINGS, "RankedBehind", "SetAside", 1);
    expect(summedPartings([one, one]).Dropped).toBe(2);
  });

  it("adds the places", () => {
    const one = {
      ...NO_PARTINGS,
      places: { ...NO_PARTINGS.places, NeverOffered: 2 },
    };
    expect(summedPartings([one, one]).places.NeverOffered).toBe(4);
  });
});
