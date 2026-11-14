import { describe, expect, it } from "vitest";
import {
  roleInLine,
  rolesApproached,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";

const C5 = 72;
const D5 = 74;
const E5 = 76;
const G5 = 79;
const B4 = 71;

describe("roleInLine", () => {
  it("gives a note between two others, moving by step one way, the role of a passing tone", () => {
    expect(roleInLine(C5, D5, E5)).toBe("Passing");
  });

  it("gives a note that leaves another by step and returns to it the role of a neighbor tone", () => {
    expect(roleInLine(C5, D5, C5)).toBe("Neighbor");
  });

  it("gives a note reached by step and left by leap the role of an incomplete neighbor tone", () => {
    expect(roleInLine(C5, D5, G5)).toBe("IncompleteNeighbor");
  });

  it("gives a note reached by leap and left by step the role of an incomplete neighbor tone", () => {
    expect(roleInLine(G5, D5, C5)).toBe("IncompleteNeighbor");
  });

  it("gives a note repeated and left down by step the role of a suspension", () => {
    expect(roleInLine(D5, D5, C5)).toBe("Suspension");
  });

  it("gives a note repeated and left up by step the role of a retardation", () => {
    expect(roleInLine(B4, B4, C5)).toBe("Retardation");
  });

  it("gives a note reached by step and repeated the role of an anticipation", () => {
    expect(roleInLine(C5, D5, D5)).toBe("Anticipation");
  });

  it("gives no role to a note reached and left by leap", () => {
    expect(roleInLine(C5, G5, C5)).toBeUndefined();
  });

  it("gives no role to a note that turns back by step to a different note", () => {
    expect(roleInLine(C5, D5, 73)).toBeUndefined();
  });
});

describe("rolesApproached", () => {
  it("allows only a suspension or retardation for a note repeated as the chord arrives", () => {
    expect(rolesApproached("CommonTone", true)).toEqual([
      "Suspension",
      "Retardation",
    ]);
  });

  it("allows no role for a note repeated after the chord arrives", () => {
    expect(rolesApproached("CommonTone", false)).toEqual([]);
  });

  it("allows an anticipation only after the chord arrives", () => {
    expect(rolesApproached("Step", true)).not.toContain("Anticipation");
  });
});
