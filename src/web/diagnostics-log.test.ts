import { describe, expect, it } from "vitest";
import { createDiagnosticsLog, summarize } from "#web/diagnostics-log.ts";

describe("createDiagnosticsLog", () => {
  it("lists entries in the order they were recorded", () => {
    const log = createDiagnosticsLog(10, () => 0);
    log.record("first", "a");
    log.record("second", "b");
    expect(log.entries().map((entry) => entry.kind)).toEqual([
      "first",
      "second",
    ]);
  });

  it("stamps each entry with the time it was recorded", () => {
    const log = createDiagnosticsLog(10, () => 1234);
    log.record("midi", "x");
    expect(log.entries()[0]?.at).toBe(1234);
  });

  describe("when more entries arrive than it can hold", () => {
    it("keeps only the most recent ones", () => {
      const log = createDiagnosticsLog(2, () => 0);
      for (const detail of ["a", "b", "c"]) log.record("kind", detail);
      expect(log.entries().map((entry) => entry.detail)).toEqual(["b", "c"]);
    });
  });
});

describe("summarize", () => {
  it("writes a short value as JSON", () => {
    expect(summarize({ midi: 60 }, 100)).toBe('{"midi":60}');
  });

  it("cuts a long value to the given length and marks the cut", () => {
    expect(summarize({ text: "x".repeat(50) }, 11)).toBe('{"text":"x…');
  });
});
