import { describe, expect, it } from "vitest";
import { likelihoodsCarried } from "#state/harmonicAnalysis/engine/ranking/likelihoodsCarried.ts";

describe("likelihoodsCarried", () => {
  const likelihoods = new Map([
    ["listed", 1],
    ["settled", 0.5],
  ]);

  it("leaves out the likelihood of a hypothesis no longer listed", () => {
    expect([
      ...likelihoodsCarried(likelihoods, (id) => id === "listed").keys(),
    ]).toEqual(["listed"]);
  });

  it("keeps the likelihoods as they are where every hypothesis is listed", () => {
    expect(likelihoodsCarried(likelihoods, () => true)).toBe(likelihoods);
  });
});
