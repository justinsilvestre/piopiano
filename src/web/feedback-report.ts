import type { DiagnosticsEntry } from "#web/diagnostics-log.ts";

/** Where the development server accepts feedback reports. */
export const FEEDBACK_PATH = "/__feedback";

/** A note from the person testing the app, sent with the events that led up to it. */
export type FeedbackReport = {
  note: string;
  sentAt: number;
  url: string;
  userAgent: string;
  entries: DiagnosticsEntry[];
  /** Descriptions of parts of the app's state at the moment the report was sent. */
  snapshots: { title: string; lines: string[] }[];
};

/** Writes a report as Markdown, timing each event in seconds before the report was sent. */
export function formatFeedbackReport(report: FeedbackReport): string {
  const events = report.entries.map(
    (entry) =>
      `${((entry.at - report.sentAt) / 1000).toFixed(3)}s  ${entry.kind}  ${entry.detail}`,
  );
  return [
    `# Feedback sent ${new Date(report.sentAt).toISOString()}`,
    "",
    report.note || "(no note)",
    "",
    `- **Page:** ${report.url}`,
    `- **Browser:** ${report.userAgent}`,
    "",
    "## Recent events",
    "",
    "```",
    ...events,
    "```",
    "",
    ...report.snapshots.flatMap(({ title, lines }) => [
      `## ${title}`,
      "",
      "```",
      ...lines,
      "```",
      "",
    ]),
  ].join("\n");
}

/** Names a report's file after the time it was sent, so that files sort in the order they arrived. */
export function feedbackFileName(report: FeedbackReport): string {
  const stamp = new Date(report.sentAt).toISOString().slice(0, 19);
  return `feedback-${stamp.replaceAll(":", "-")}.tmp.md`;
}

export function isFeedbackReport(value: unknown): value is FeedbackReport {
  const candidate = value as Partial<FeedbackReport> | null;
  return (
    typeof candidate?.note === "string" &&
    typeof candidate.sentAt === "number" &&
    typeof candidate.url === "string" &&
    typeof candidate.userAgent === "string" &&
    Array.isArray(candidate.entries) &&
    Array.isArray(candidate.snapshots)
  );
}
