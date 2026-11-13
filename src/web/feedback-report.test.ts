import { describe, expect, it } from "vitest";
import {
  type FeedbackReport,
  feedbackFileName,
  formatFeedbackReport,
  isFeedbackReport,
} from "#web/feedback-report.ts";

function report(overrides: Partial<FeedbackReport> = {}): FeedbackReport {
  return {
    note: "Keys stopped working",
    sentAt: Date.UTC(2026, 10, 10, 20, 30, 5),
    url: "http://192.168.1.2:5173/piece/x",
    userAgent: "iPad",
    entries: [
      {
        at: Date.UTC(2026, 10, 10, 20, 30, 3, 500),
        kind: "midi in",
        detail: "[144,60,80]",
      },
    ],
    snapshots: [
      { title: "MIDI inputs", lines: ["Piano (piano) connected open"] },
    ],
    ...overrides,
  };
}

describe("formatFeedbackReport", () => {
  it("includes the note", () => {
    expect(formatFeedbackReport(report())).toContain("Keys stopped working");
  });

  it("shows each event's time as seconds before the report was sent", () => {
    expect(formatFeedbackReport(report())).toContain(
      "-1.500s  midi in  [144,60,80]",
    );
  });

  it("includes each snapshot of the state when the report was sent", () => {
    expect(formatFeedbackReport(report())).toContain(
      "## MIDI inputs\n\n```\nPiano (piano) connected open\n```",
    );
  });
});

describe("feedbackFileName", () => {
  it("names the file after the time the report was sent", () => {
    expect(feedbackFileName(report())).toBe(
      "feedback-2026-11-10T20-30-05.tmp.md",
    );
  });
});

describe("isFeedbackReport", () => {
  it("accepts a complete report", () => {
    expect(isFeedbackReport(report())).toBe(true);
  });

  it("rejects a value without entries", () => {
    expect(isFeedbackReport({ ...report(), entries: undefined })).toBe(false);
  });
});
