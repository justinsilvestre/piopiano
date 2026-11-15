import { describe, expect, it } from "vitest";
import {
  isLeadingToneMet,
  isSeventhMet,
  leadingToneOf,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

describe("leadingToneOf", () => {
  it("is a half step below the tonic", () => {
    expect(leadingToneOf(C_MAJOR)).toBe(11);
  });
});

describe("isLeadingToneMet", () => {
  it("is met by the tonic a half step above", () => {
    expect(isLeadingToneMet(C_MAJOR, { before: 74, note: 71, after: 72 })).toBe(
      true,
    );
  });

  it("is unmet by a leap away", () => {
    expect(isLeadingToneMet(C_MAJOR, { before: 74, note: 71, after: 67 })).toBe(
      false,
    );
  });

  it("expects nothing in a line falling stepwise from the tonic", () => {
    expect(
      isLeadingToneMet(C_MAJOR, { before: 72, note: 71, after: 69 }),
    ).toBeUndefined();
  });
});

describe("isSeventhMet", () => {
  it("is met by a step down", () => {
    expect(isSeventhMet(65, 64)).toBe(true);
  });

  it("is met by the same note again", () => {
    expect(isSeventhMet(65, 65)).toBe(true);
  });

  it("is unmet by a step up", () => {
    expect(isSeventhMet(65, 67)).toBe(false);
  });
});
