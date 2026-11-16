/**
 * Turns the engine's snapshots into the analysis the screen shows. Each change the engine records at an event becomes a revision
 * that states the hypothesis's span, standing, and fit, with the conditions of its pattern behind the change as evidence.
 */

import { equals } from "#core/equals.ts";
import type {
  Analysis,
  AnalysisNote,
  Condition,
  Hypothesis,
  Layer,
  MusicalEvent,
  Ranking,
  Revision,
  RevisionKind,
  Span,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import type {
  Change,
  ChangeKind,
} from "#state/harmonicAnalysis/engine/changes.ts";
import {
  dependenceOf,
  supportsAmong,
  supportsOf,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis as EngineHypothesis,
  isLive,
  type Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { projectionsOf } from "#state/harmonicAnalysis/engine/projections.ts";
import { rivalIndexOf } from "#state/harmonicAnalysis/engine/rivalIndex.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";

export type Passage = Readonly<{
  title: string;
  composer: string;
  excerpt: string;
  musicXml: string;
}>;

export function toAnalysis(
  passage: Passage,
  observations: Observations,
  snapshots: readonly Snapshot[],
): Analysis {
  const first = observations.events[0];
  const length = Math.max(0, ...observations.notes.map((note) => note.end));
  const onsetOf = (eventIndex: number) =>
    observations.events[eventIndex]?.onset ?? length;
  const shownIds = new Set<string>();
  const events = snapshots.map((snapshot, index): MusicalEvent => {
    for (const change of snapshot.changes)
      if (isOpening(change.kind) && isShown(snapshot, change.hypothesisId))
        shownIds.add(change.hypothesisId);
    return {
      onset: onsetOf(index),
      heard: heardAt(observations, index),
      revisions: snapshot.changes.flatMap((change) => {
        const hypothesis = snapshot.hypotheses.get(change.hypothesisId);
        return hypothesis !== undefined && shownIds.has(hypothesis.id)
          ? [revisionOf(change, hypothesis, onsetOf)]
          : [];
      }),
      rankings: rankingsOf(snapshot, shownIds),
      likelihoods: snapshot.likelihoods,
    };
  });
  const hypotheses = hypothesesOf(observations, snapshots, shownIds);
  const restingAtEnd = new Map(
    hypotheses.map((each) => [each.id, each.dependsOn ?? []]),
  );
  return {
    ...passage,
    firstMeasureNumber: first?.measureNumber ?? 1,
    measureLength: first?.measureLength ?? 1,
    beatLength: beatLengthOf(first?.timeSignature ?? { beats: 4, beatType: 4 }),
    length,
    keySignatureFifths: first?.keySignature.fifths ?? 0,
    events: events.map((event, index) => ({
      ...event,
      dependsOn: restingOtherwise(snapshots[index], restingAtEnd),
    })),
    hypotheses,
    notes: notesOf(observations),
  };
}

function notesOf(observations: Observations): readonly AnalysisNote[] {
  const lineOf = (id: number): number => {
    const before = observations.previousInLine.get(id);
    return before === undefined ? id : lineOf(before);
  };
  return observations.notes.map((note) => ({
    id: note.id,
    midi: note.midi,
    spelling: note.spelling,
    onset: note.onset,
    end: note.end,
    eventIndex: note.eventIndex,
    lineId: lineOf(note.id),
  }));
}

/** The notes a hypothesis is about, where it is about particular notes. */
function noteIdsOf(hypothesis: EngineHypothesis): readonly number[] {
  if (hypothesis.kind === "Chord") return hypothesis.memberIds;
  if (hypothesis.kind === "Embellishment" || hypothesis.kind === "Bass")
    return [hypothesis.noteId];
  if (hypothesis.kind === "Line") return hypothesis.noteIds;
  return [];
}

const KINDS = {
  Opened: "Emergence",
  Recovered: "Recovery",
  Recontextualized: "Recontextualization",
  Strengthened: "Strengthening",
  Weakened: "Weakening",
  FitRaised: "FitGain",
  FitLowered: "FitLoss",
  Bounded: "Boundary",
  Resegmented: "Resegmentation",
  Closed: "Closure",
  Outranked: "Weakening",
} satisfies Record<ChangeKind, RevisionKind>;

const STANDINGS = {
  Open: "Live",
  Ended: "Live",
  Unlikely: "SetAside",
  Closed: "RuledOut",
} satisfies Record<Status, Standing>;

function isOpening(kind: ChangeKind): boolean {
  return kind === "Opened" || kind === "Recontextualized";
}

/** Whether the hypothesis is still possible after the event. One that opens already ruled out is never shown. */
function isShown(snapshot: Snapshot, id: string): boolean {
  const hypothesis = snapshot.hypotheses.get(id);
  return hypothesis !== undefined && isLive(hypothesis);
}

function revisionOf(
  change: Change,
  hypothesis: EngineHypothesis,
  onsetOf: (eventIndex: number) => number,
): Revision {
  const span: Span = {
    start: onsetOf(hypothesis.start),
    end: hypothesis.end === undefined ? undefined : onsetOf(hypothesis.end),
  };
  return {
    hypothesisId: hypothesis.id,
    kind: KINDS[change.kind],
    span,
    standing: STANDINGS[hypothesis.status],
    fit: hypothesis.fit,
    evidence: change.reasons.map(
      (reason): Condition => ({
        kind: "Condition",
        condition: reason.condition,
        isMet: reason.isMet,
        ...(reason.isPending === true ? { isPending: true } : {}),
        ...(reason.via === undefined ? {} : { via: reason.via }),
      }),
    ),
  };
}

/**
 * What each hypothesis shown rests on after the snapshot, by id, where that differs from what it rests on at the end of the passage.
 * Only hypotheses shown are counted among what a hypothesis rests on.
 */
function restingOtherwise(
  snapshot: Snapshot | undefined,
  restingAtEnd: ReadonlyMap<string, readonly string[]>,
): ReadonlyMap<string, readonly string[]> {
  const all = snapshot?.hypotheses ?? new Map<string, EngineHypothesis>();
  const chords = [...all.values()].filter((each) => each.kind === "Chord");
  return new Map(
    [...restingAtEnd].flatMap(([id, atEnd]) => {
      const hypothesis = all.get(id);
      if (hypothesis === undefined) return [];
      const now = supportsAmong(
        (ground) => all.get(ground),
        () => chords,
        hypothesis,
      )
        .map((each) => each.id)
        .filter((each) => restingAtEnd.has(each));
      return equals(now, atEnd) ? [] : [[id, now] as const];
    }),
  );
}

function hypothesesOf(
  observations: Observations,
  snapshots: readonly Snapshot[],
  shownIds: ReadonlySet<string>,
): readonly Hypothesis[] {
  const all =
    snapshots.at(-1)?.hypotheses ?? new Map<string, EngineHypothesis>();
  const rivalIndex = rivalIndexOf(
    snapshots.map((snapshot) => snapshot.hypotheses),
    shownIds,
  );
  return [...shownIds].flatMap((id) => {
    const hypothesis = all.get(id);
    if (hypothesis === undefined) return [];
    const dependsOn = supportsOf(all, hypothesis)
      .map((each) => each.id)
      .filter((each) => shownIds.has(each));
    const dependence = dependenceOf(hypothesis);
    const rivals = rivalIndex.get(id) ?? [];
    const noteIds = noteIdsOf(hypothesis);
    const projections = projectionsOf(observations, all, hypothesis);
    return [
      {
        id,
        layer: hypothesis.layer,
        label: hypothesis.label,
        claim: hypothesis.claim,
        pattern: hypothesis.pattern,
        ...(dependsOn.length > 0 ? { dependsOn } : {}),
        ...(dependence === "All" ? {} : { dependence }),
        ...(rivals.length > 0 ? { rivals } : {}),
        ...(noteIds.length > 0 ? { noteIds } : {}),
        ...(projections.length > 0 ? { projections } : {}),
      },
    ];
  });
}

/** What begins at the event, such as "C5 and C3 begin." */
function heardAt(observations: Observations, eventIndex: number): string {
  const names = (observations.events[eventIndex]?.struckIds ?? []).flatMap(
    (id) => {
      const note = observations.notes[id];
      return note === undefined
        ? []
        : [`${nameOf(note.spelling)}${Math.floor(note.midi / 12) - 1}`];
    },
  );
  if (names.length === 0) return "Nothing new begins.";
  const listed =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${listed} ${names.length === 1 ? "begins" : "begin"}.`;
}

const LAYERS_RANKED = {
  Bass: "Voice",
  Chord: "Harmony",
  Key: "Key",
  Phrase: "Phrase",
} as const;

/** The snapshot's rankings by layer, among the hypotheses shown. */
function rankingsOf(
  snapshot: Snapshot,
  shownIds: ReadonlySet<string>,
): Readonly<Partial<Record<Layer, Ranking>>> {
  const isShown = (id: string) => shownIds.has(id);
  return Object.fromEntries(
    Object.entries(snapshot.rankings).flatMap(([kind, ranking]) =>
      ranking === undefined
        ? []
        : [
            [
              LAYERS_RANKED[kind as keyof typeof LAYERS_RANKED],
              {
                ...ranking,
                best: ranking.best.filter((step) => isShown(step.id)),
                alternatives: ranking.alternatives
                  .filter((each) => isShown(each.id))
                  .map((each) => ({
                    ...each,
                    path: each.path.filter((step) => isShown(step.id)),
                  })),
              },
            ],
          ],
    ),
  );
}
