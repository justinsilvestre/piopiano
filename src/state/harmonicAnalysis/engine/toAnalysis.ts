/**
 * Turns the engine's states into the analysis the screen shows: each reading that gains real support becomes a hypothesis,
 * and each event's revisions record how the readings' support and spans changed, with the findings that changed them.
 */
import type {
  Analysis,
  Evidence,
  Hypothesis,
  Layer,
  MusicalEvent,
  Revision,
  RevisionKind,
  Span,
} from "#state/harmonicAnalysis/analysis.ts";
import { SET_ASIDE_BELOW } from "#state/harmonicAnalysis/belief.ts";
import type { State } from "#state/harmonicAnalysis/engine/engine.ts";
import { heardText } from "#state/harmonicAnalysis/engine/heardText.ts";
import { linksOf } from "#state/harmonicAnalysis/engine/links.ts";
import { reasonsFor } from "#state/harmonicAnalysis/engine/provenance.ts";
import type { Reading } from "#state/harmonicAnalysis/engine/readings.ts";
import {
  type Snapshot,
  snapshotOf,
} from "#state/harmonicAnalysis/engine/support.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";

export type Passage = Readonly<{
  title: string;
  composer: string;
  excerpt: string;
  musicXml: string;
}>;

/** A change of support smaller than this is not recorded as a revision. */
const SMALLEST_CHANGE = 0.05;

export function toAnalysis(
  passage: Passage,
  observations: Observations,
  states: readonly State[],
): Analysis {
  const snapshots = states.map(snapshotOf);
  const shownIds = [
    ...new Set(
      snapshots.flatMap((snapshot) =>
        [...snapshot.supports]
          .filter(([, support]) => support >= SET_ASIDE_BELOW)
          .map(([id]) => id),
      ),
    ),
  ];
  const first = observations.events[0];
  const timeSignature = first?.timeSignature ?? { beats: 4, beatType: 4 };
  return {
    ...passage,
    firstMeasureNumber: first?.measureNumber ?? 1,
    measureLength: timeSignature.beats / timeSignature.beatType,
    beatLength: beatLengthOf(timeSignature),
    length: Math.max(0, ...observations.notes.map((note) => note.end)),
    events: eventsOf(observations, snapshots, shownIds),
    hypotheses: hypothesesOf(snapshots, shownIds),
  };
}

type Reported = { support: number; span: Span };

function eventsOf(
  observations: Observations,
  snapshots: readonly Snapshot[],
  ids: readonly string[],
): readonly MusicalEvent[] {
  const reported = new Map<string, Reported>();
  return snapshots.map((snapshot, index) => {
    const event = observations.events[index];
    const revisions = ids.flatMap((id) => {
      const revision = revisionOf(
        id,
        snapshots[index - 1],
        snapshot,
        reported.get(id),
        event?.onset ?? 0,
      );
      if (revision !== undefined)
        reported.set(id, {
          support: revision.support ?? 0,
          span: revision.span ??
            reported.get(id)?.span ?? { start: 0, end: undefined },
        });
      return revision === undefined ? [] : [revision];
    });
    return {
      onset: event?.onset ?? 0,
      heard: heardText(snapshot.state.heard),
      revisions,
    };
  });
}

function revisionOf(
  id: string,
  before: Snapshot | undefined,
  after: Snapshot,
  reported: Reported | undefined,
  onset: number,
): Revision | undefined {
  const support = Math.round((after.supports.get(id) ?? 0) * 100) / 100;
  const reading = after.readings.get(id);
  const span =
    reading === undefined
      ? reported?.span
      : { start: reading.start, end: reading.end };
  if (reported === undefined)
    return support >= SET_ASIDE_BELOW && span !== undefined
      ? withEvidence(id, "Emergence", span, { from: 0, to: support }, [
          before,
          after,
        ])
      : undefined;
  const isSpanChanged =
    span !== undefined &&
    (span.start !== reported.span.start || span.end !== reported.span.end);
  const change = support - reported.support;
  if (Math.abs(change) >= SMALLEST_CHANGE)
    return withEvidence(
      id,
      supportKind(reading, reported, support, onset),
      isSpanChanged ? span : undefined,
      { from: reported.support, to: support },
      [before, after],
    );
  if (!isSpanChanged || span === undefined) return undefined;
  return {
    hypothesisId: id,
    kind: reported.span.end === undefined ? "Boundary" : "Resegmentation",
    span,
    support: reported.support,
    evidence: [
      {
        rule: "Continuity",
        weight: 0,
        note:
          span.end === undefined
            ? "The span goes on."
            : "The span ends where the next one begins.",
      },
    ],
  };
}

function supportKind(
  reading: Reading | undefined,
  reported: Reported,
  support: number,
  onset: number,
): RevisionKind {
  const isLookingBack =
    reported.span.end !== undefined && reported.span.end <= onset;
  if (support > reported.support && reported.support < SET_ASIDE_BELOW)
    return "Recovery";
  if (isLookingBack && reading?.layer === "Melody") return "Reclassification";
  if (isLookingBack && reading?.layer === "Function")
    return "Recontextualization";
  return support > reported.support ? "Strengthening" : "Weakening";
}

/** A revision that sets the support, with the findings behind the change shared out among them in proportion to how much each moved it. */
function withEvidence(
  id: string,
  kind: RevisionKind,
  span: Span | undefined,
  { from, to: support }: Readonly<{ from: number; to: number }>,
  [before, after]: readonly [Snapshot | undefined, Snapshot],
): Revision {
  const change = support - from;
  const reasons = reasonsFor(id, before, after, change === 0 ? 1 : change);
  const total = reasons.reduce((sum, reason) => sum + reason.margin, 0);
  const evidence: Evidence[] = reasons.map((reason) => ({
    rule: reason.rule,
    weight:
      total === 0
        ? 0
        : Math.round((change * reason.margin * 100) / total) / 100,
    note: reason.description,
  }));
  return {
    hypothesisId: id,
    kind,
    ...(span === undefined ? {} : { span }),
    support,
    evidence,
  };
}

function hypothesesOf(
  snapshots: readonly Snapshot[],
  ids: readonly string[],
): readonly Hypothesis[] {
  const latest = new Map<string, Reading>();
  for (const snapshot of snapshots)
    for (const id of ids) {
      const reading = snapshot.readings.get(id);
      if (reading !== undefined) latest.set(id, reading);
    }
  const links = linksOf(snapshots, ids, latest);
  return ids.flatMap((id) => {
    const reading = latest.get(id);
    if (reading === undefined) return [];
    const link = links.get(id);
    return [
      {
        id,
        layer: reading.layer satisfies Layer,
        label: reading.label,
        claim: reading.claim,
        ...(link?.dependsOn.length ? { dependsOn: link.dependsOn } : {}),
        ...(link?.rivals.length ? { rivals: link.rivals } : {}),
        ...(link?.sharesSpanWith === undefined
          ? {}
          : { sharesSpanWith: link.sharesSpanWith }),
      },
    ];
  });
}
