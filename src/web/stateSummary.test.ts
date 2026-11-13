import { describeState } from "#web/stateSummary.ts";

describe("describeState", () => {
  it("writes each field as JSON", () => {
    expect(describeState({ route: { kind: "HomeRoute" } }, 100)).toEqual([
      'route = {"kind":"HomeRoute"}',
    ]);
  });

  it("describes the session a field at a time", () => {
    expect(describeState({ session: { now: 5, heldKeys: [60] } }, 100)).toEqual(
      ["session.now = 5", "session.heldKeys = [60]"],
    );
  });

  it("writes maps as objects", () => {
    expect(describeState({ excerpts: new Map([["a", 1]]) }, 100)).toEqual([
      'excerpts = {"a":1}',
    ]);
  });

  it("writes sets as arrays", () => {
    expect(describeState({ shipped: new Set(["a"]) }, 100)).toEqual([
      'shipped = ["a"]',
    ]);
  });

  it("cuts long values", () => {
    expect(describeState({ title: "abcdefgh" }, 5)).toEqual(['title = "abc…']);
  });
});
