/** Makes a long analysis out of a short one, to measure how the analysis page's calculations scale. */
import type {
  Analysis,
  Hypothesis,
  MusicalEvent,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { commonTimeMeasures } from "#state/harmonicAnalysis/authoring.ts";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";

/**
 * The analysis repeated end to end: each copy has its own hypotheses, and its events and spans come later by the copy's length.
 * A span still going on when a copy ends is ended there by the first event of the next copy, as an analyser would end it.
 */
export function repeated(analysis: Analysis, copies: number): Analysis {
  const named = (id: string, copy: number) => `${id}#${copy}`;
  const lastEvent = analysis.events.length - 1;
  const stillGoingOn = beliefsAt(analysis, lastEvent).filter(
    ({ hypothesis, span }) =>
      span.end === undefined && hypothesis.sharesSpanWith === undefined,
  );
  const hypotheses: Hypothesis[] = [];
  const events: MusicalEvent[] = [];
  for (let copy = 0; copy < copies; copy++) {
    const shift = copy * analysis.length;
    const closing: Revision[] =
      copy === 0
        ? []
        : stillGoingOn.map(({ hypothesis, span }) => ({
            hypothesisId: named(hypothesis.id, copy - 1),
            kind: "Boundary",
            span: {
              start: span.start + shift - analysis.length,
              end: shift,
            },
            evidence: [],
          }));
    for (const hypothesis of analysis.hypotheses)
      hypotheses.push({
        ...hypothesis,
        id: named(hypothesis.id, copy),
        dependsOn: hypothesis.dependsOn?.map((id) => named(id, copy)),
        rivals: hypothesis.rivals?.map((id) => named(id, copy)),
        sharesSpanWith:
          hypothesis.sharesSpanWith && named(hypothesis.sharesSpanWith, copy),
      });
    analysis.events.forEach((event, position) => {
      const revisions = event.revisions.map((revision) => ({
        ...revision,
        hypothesisId: named(revision.hypothesisId, copy),
        span: revision.span && {
          start: revision.span.start + shift,
          end:
            revision.span.end === undefined
              ? undefined
              : revision.span.end + shift,
        },
        evidence: revision.evidence.map((evidence) => ({
          ...evidence,
          via: evidence.via && named(evidence.via, copy),
        })),
      }));
      events.push({
        ...event,
        onset: event.onset + shift,
        revisions: position === 0 ? [...closing, ...revisions] : revisions,
      });
    });
  }
  return {
    measures: commonTimeMeasures(copies * analysis.measures.length),
    length: copies * analysis.length,
    events,
    hypotheses,
  };
}
