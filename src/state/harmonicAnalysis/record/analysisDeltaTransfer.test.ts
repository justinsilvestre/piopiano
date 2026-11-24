import { describe, expect, it } from "vitest";
import {
  generalRules,
  patterns,
} from "#state/harmonicAnalysis/patterns/catalog.ts";
import {
  deltaReceived,
  deltaToSend,
} from "#state/harmonicAnalysis/record/analysisDeltaTransfer.ts";

const pattern = patterns[0];
const rule = generalRules[0];

const sentAndReceived = <T>(value: T): T =>
  deltaReceived(structuredClone(deltaToSend(value)), new Map());

describe("deltaToSend", () => {
  it("makes a value holding catalog patterns safe to copy to another thread", () => {
    expect(() =>
      structuredClone(deltaToSend({ held: [{ pattern, rule }] })),
    ).not.toThrow();
  });
});

describe("deltaReceived", () => {
  it("gives back the catalog's own pattern", () => {
    expect(sentAndReceived({ held: [{ pattern }] }).held[0]?.pattern).toBe(
      pattern,
    );
  });

  it("gives back the catalog's own general rule", () => {
    expect(sentAndReceived({ ground: { rule } }).ground.rule).toBe(rule);
  });

  it("keeps maps", () => {
    expect(
      sentAndReceived({ byId: new Map([["a", { pattern }]]) }).byId.get("a")
        ?.pattern,
    ).toBe(pattern);
  });

  it("keeps everything else as it was", () => {
    const value = { onset: 0.5, heard: "C", list: [1, undefined, "x"] };
    expect(sentAndReceived(value)).toEqual(value);
  });

  it("keeps each string received once, across deliveries", () => {
    const strings = new Map<string, string>();
    for (const delta of [{ id: "chord:1" }, { ids: ["chord:1", "key:C"] }])
      deltaReceived(structuredClone(deltaToSend(delta)), strings);
    expect([...strings.keys()]).toEqual(["chord:1", "key:C"]);
  });
});
