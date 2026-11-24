import { describe, expect, it } from "vitest";
import { hypothesesOf } from "#state/harmonicAnalysis/analysis.ts";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";

const lastEvent = analysis.events.length - 1;
const ids = new Set(hypothesesOf(analysis).map((hypothesis) => hypothesis.id));
const revisions = analysis.events.flatMap((event, eventIndex) =>
  event.revisions.map((revision) => ({ eventIndex, revision })),
);
const firstRevisionOf = (id: string) =>
  revisions.find(({ revision }) => revision.hypothesisId === id);

/** The hypotheses whose evidence adds up to a likelihood outside the range from 0 to 1. */
function outOfRange(): string[] {
  const sums = new Map<string, number>();
  const found = new Set<string>();
  for (const { revision } of revisions) {
    const sum = revision.evidence.reduce(
      (total, evidence) =>
        total + (evidence.kind === "Weighed" ? evidence.weight : 0),
      sums.get(revision.hypothesisId) ?? 0,
    );
    sums.set(revision.hypothesisId, sum);
    if (sum < -0.001 || sum > 1.001) found.add(revision.hypothesisId);
  }
  return [...found];
}

/**
 * The hand-written analysis records how the passage was first heard, before the engine analysed it.
 * These tests check that record, not the engine, which now hears measure 8 differently: it keeps C major likeliest at the cadence and offers G major beside it.
 */
describe("clementiSonatina, the record of the first hearing", () => {
  it("has one event for each of the passage's 53 steps", () => {
    expect(analysis.events).toHaveLength(53);
  });

  it("lists its events in the order they are heard", () => {
    const onsets = analysis.events.map((event) => event.onset);
    expect(onsets).toEqual([...new Set(onsets)].sort((a, b) => a - b));
  });

  it("revises only hypotheses it defines", () => {
    expect(
      revisions
        .map(({ revision }) => revision.hypothesisId)
        .filter((id) => !ids.has(id)),
    ).toEqual([]);
  });

  it("refers only to hypotheses it defines", () => {
    expect(
      hypothesesOf(analysis)
        .flatMap((hypothesis) => [
          ...(hypothesis.dependsOn ?? []),
          ...(hypothesis.rivals ?? []),
          ...(hypothesis.sharesSpanWith === undefined
            ? []
            : [hypothesis.sharesSpanWith]),
        ])
        .filter((id) => !ids.has(id)),
    ).toEqual([]);
  });

  it("proposes every hypothesis by the end", () => {
    expect(beliefsAt(analysis, lastEvent)).toHaveLength(
      hypothesesOf(analysis).length,
    );
  });

  it("gives every hypothesis a span when it is proposed", () => {
    expect(
      hypothesesOf(analysis)
        .filter(
          (hypothesis) =>
            hypothesis.sharesSpanWith === undefined &&
            firstRevisionOf(hypothesis.id)?.revision.span === undefined,
        )
        .map((hypothesis) => hypothesis.id),
    ).toEqual([]);
  });

  it("proposes each hypothesis no earlier than the ones it depends on", () => {
    const emergedAt = (id: string) =>
      firstRevisionOf(id)?.eventIndex ?? Number.POSITIVE_INFINITY;
    expect(
      hypothesesOf(analysis)
        .filter((hypothesis) =>
          [
            ...(hypothesis.dependsOn ?? []),
            ...(hypothesis.sharesSpanWith === undefined
              ? []
              : [hypothesis.sharesSpanWith]),
          ].some((id) => emergedAt(id) > emergedAt(hypothesis.id)),
        )
        .map((hypothesis) => hypothesis.id),
    ).toEqual([]);
  });

  it("never looks ahead: no span reaches past the event that sets it", () => {
    expect(
      revisions
        .filter(({ eventIndex, revision }) => {
          const onset = analysis.events[eventIndex]?.onset ?? 0;
          const nextOnset =
            analysis.events[eventIndex + 1]?.onset ?? analysis.length;
          const span = revision.span;
          return (
            span !== undefined &&
            (span.start > onset || (span.end ?? onset) > nextOnset)
          );
        })
        .map(({ revision }) => revision.hypothesisId),
    ).toEqual([]);
  });

  it("keeps every hypothesis's likelihood between 0 and 1 without clamping", () => {
    expect(outOfRange()).toEqual([]);
  });

  it("ends with G major likelier than C major for the last measures", () => {
    const likelihood = (id: string) =>
      beliefsAt(analysis, lastEvent).find(
        (belief) => belief.hypothesis.id === id,
      )?.likelihood ?? 0;
    expect(likelihood("key-G")).toBeGreaterThan(likelihood("key-C-on"));
  });
});
