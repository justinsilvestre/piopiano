/** Short ways to write out an analysis by hand, for a passage in 4/4 that starts at measure 1. */
import type {
  Evidence,
  MusicalEvent,
  Revision,
  RevisionKind,
  Span,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Rule } from "#state/harmonicAnalysis/rule.ts";

/** The time of a beat of a measure, in whole notes from the start. Beat 2.5 is halfway between beats 2 and 3. */
export function at(measure: number, beat: number): number {
  return measure - 1 + (beat - 1) / 4;
}

/** A span that starts at a beat and is still going on. */
export function from(measure: number, beat: number): Span {
  return { start: at(measure, beat), end: undefined };
}

export function between(start: number, end: number): Span {
  return { start, end };
}

export function heard(
  onset: number,
  description: string,
  ...revisions: readonly Revision[]
): MusicalEvent {
  return { onset, heard: description, revisions };
}

export function because(rule: Rule, weight: number, note: string): Evidence {
  return { kind: "Weighed", rule, weight, note };
}

/** Evidence that follows from a change to another hypothesis rather than from the notes directly. */
export function following(via: string, weight: number, note: string): Evidence {
  return { kind: "Weighed", rule: "Dependency", weight, note, via };
}

/** A revision that leaves the hypothesis's span as it is. */
export function revised(
  kind: RevisionKind,
  hypothesisId: string,
  ...evidence: readonly Evidence[]
): Revision {
  return { hypothesisId, kind, evidence };
}

/** A revision that sets the hypothesis's span. */
export function spanned(
  kind: RevisionKind,
  hypothesisId: string,
  span: Span,
  ...evidence: readonly Evidence[]
): Revision {
  return { hypothesisId, kind, span, evidence };
}

export const emerged = (
  hypothesisId: string,
  span: Span,
  ...evidence: readonly Evidence[]
) => spanned("Emergence", hypothesisId, span, ...evidence);

export const stronger = (
  hypothesisId: string,
  ...evidence: readonly Evidence[]
) => revised("Strengthening", hypothesisId, ...evidence);

export const weaker = (
  hypothesisId: string,
  ...evidence: readonly Evidence[]
) => revised("Weakening", hypothesisId, ...evidence);

/** Places the end of a span that was still going on. */
export const ended = (
  hypothesisId: string,
  span: Span,
  ...evidence: readonly Evidence[]
) => spanned("Boundary", hypothesisId, span, ...evidence);

/** Proposes a hypothesis that takes its span from another one. */
export const proposed = (
  hypothesisId: string,
  ...evidence: readonly Evidence[]
) => revised("Emergence", hypothesisId, ...evidence);
