/**
 * Turns the engine's snapshots into the analysis the screen shows: its events with their revisions (see `toRevisions.ts`), ending with the end of the music,
 * and its hypotheses with what each rests on and competes with. Readings of the bass on one note are joined first (see `joinedBasses.ts`).
 */

import { equals } from "#core/equals.ts";
import { finished, type Steps } from "#core/steps.ts";
import type {
  Analysis,
  AnalysisNote,
  Hypothesis,
  Layer,
  MusicalEvent,
  Ranking,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import type { ChangeKind } from "#state/harmonicAnalysis/engine/changes.ts";
import {
  dependenceOf,
  supportsAmong,
  supportsOf,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis as EngineHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { hasStopped } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { lineOf } from "#state/harmonicAnalysis/engine/observations/lineOf.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { withAugmentedSixthNamed } from "#state/harmonicAnalysis/engine/output/augmentedSixths.ts";
import { heardInWords } from "#state/harmonicAnalysis/engine/output/heardInWords.ts";
import { joinedBassesInSteps } from "#state/harmonicAnalysis/engine/output/joinedBasses.ts";
import { movingBassClaimOf } from "#state/harmonicAnalysis/engine/output/movingBass.ts";
import { revisionsOf } from "#state/harmonicAnalysis/engine/output/toRevisions.ts";
import { rivalIndexInSteps } from "#state/harmonicAnalysis/engine/ranking/rivalIndex.ts";
import { withBeatsWritten } from "#state/harmonicAnalysis/position.ts";

export type Passage = Readonly<{
  title: string;
  composer: string;
  excerpt: string;
  musicXml: string;
}>;

export function toAnalysis(
  passage: Passage,
  observations: Observations,
  engineSnapshots: readonly Snapshot[],
): Analysis {
  return finished(toAnalysisInSteps(passage, observations, engineSnapshots));
}

/** The same analysis worked out a snapshot at a time, so that a long passage's analysis can be built in turns between other work. */
export function* toAnalysisInSteps(
  passage: Passage,
  observations: Observations,
  engineSnapshots: readonly Snapshot[],
): Steps<Analysis> {
  const { snapshots, noteIdsOf } = yield* joinedBassesInSteps(
    observations,
    engineSnapshots,
  );
  const first = observations.events[0];
  const length = Math.max(0, ...observations.notes.map((note) => note.end));
  const onsetOf = (eventIndex: number) =>
    observations.events[eventIndex]?.onset ?? length;
  const shownIds = new Set<string>();
  const events: MusicalEvent[] = [];
  for (const [index, snapshot] of snapshots.entries()) {
    const newlyShown = new Set<string>();
    for (const change of snapshot.changes)
      if (
        !shownIds.has(change.hypothesisId) &&
        isShowing(change) &&
        isShown(snapshot, change.hypothesisId)
      )
        newlyShown.add(change.hypothesisId);
    for (const id of newlyShown) shownIds.add(id);
    events.push({
      onset: onsetOf(index),
      heard: heardInWords(observations, index),
      ...(hasStopped(snapshot.heard) ? { isEnd: true as const } : {}),
      revisions: asEmerging(
        revisionsOf(snapshot, snapshots[index - 1], shownIds, onsetOf),
        newlyShown,
      ),
      rankings: rankingsOf(snapshot, shownIds),
      likelihoods: snapshot.likelihoods,
    });
    yield;
  }
  const hypotheses = (yield* hypothesesOf(
    observations,
    snapshots,
    shownIds,
  )).map((each) => {
    const noteIds = noteIdsOf.get(each.id);
    return noteIds === undefined ? each : { ...each, noteIds };
  });
  const restingAtEnd = new Map(
    hypotheses.map((each) => [each.id, each.dependsOn ?? []]),
  );
  const eventsResting: MusicalEvent[] = [];
  for (const [index, event] of events.entries()) {
    eventsResting.push({
      ...event,
      dependsOn: restingOtherwise(snapshots[index], restingAtEnd),
    });
    yield;
  }
  return {
    ...passage,
    firstMeasureNumber: first?.measureNumber ?? 1,
    measureLength: first?.measureLength ?? 1,
    beatLength: beatLengthOf(first?.timeSignature ?? { beats: 4, beatType: 4 }),
    length,
    keySignatureFifths: first?.keySignature.fifths ?? 0,
    events: eventsResting,
    hypotheses,
    notes: notesOf(observations),
    snapshots,
  };
}

function notesOf(observations: Observations): readonly AnalysisNote[] {
  return observations.notes.map((note) => ({
    id: note.id,
    midi: note.midi,
    spelling: note.spelling,
    onset: note.onset,
    end: note.end,
    eventIndex: note.eventIndex,
    lineId: lineOf(observations, note.id),
  }));
}

/** The notes a hypothesis is about, where it is about particular notes. */
function noteIdsOf(hypothesis: EngineHypothesis): readonly number[] {
  if (hypothesis.kind === "Chord") return hypothesis.memberIds;
  if (hypothesis.kind === "Embellishment" || hypothesis.kind === "Bass")
    return [hypothesis.noteId];
  if (hypothesis.kind === "Pedal") return hypothesis.noteIds;
  return [];
}

export function isOpening(kind: ChangeKind): boolean {
  return kind === "Opened" || kind === "Recontextualized";
}

/**
 * Whether the change may first show its hypothesis: one that opens it, or one that brings it back.
 * The engine may open a hypothesis already set aside, when what was heard before does not yet favor it, and take it up only later.
 */
export function isShowing(change: Readonly<{ kind: ChangeKind }>): boolean {
  return isOpening(change.kind) || change.kind === "Recovered";
}

/** The revisions with those of the hypotheses first shown at the event told as their emergence, whatever change brought them in. */
export function asEmerging(
  revisions: readonly Revision[],
  newlyShown: ReadonlySet<string>,
): readonly Revision[] {
  return revisions.map((revision) =>
    newlyShown.has(revision.hypothesisId) && revision.kind !== "Emergence"
      ? { ...revision, kind: "Emergence" }
      : revision,
  );
}

/** Whether the hypothesis is still possible after the event. One that opens already ruled out is never shown. */
export function isShown(snapshot: Snapshot, id: string): boolean {
  const hypothesis = snapshot.hypotheses.get(id);
  return hypothesis !== undefined && isLive(hypothesis);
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

function* hypothesesOf(
  observations: Observations,
  snapshots: readonly Snapshot[],
  shownIds: ReadonlySet<string>,
): Steps<readonly Hypothesis[]> {
  const all =
    snapshots.at(-1)?.hypotheses ?? new Map<string, EngineHypothesis>();
  const rivalIndex = yield* rivalIndexInSteps(
    snapshots.map((snapshot) => snapshot.hypotheses),
    shownIds,
  );
  return [...shownIds].flatMap((id) => {
    const hypothesis = all.get(id);
    if (hypothesis === undefined) return [];
    const dependsOn = supportsOf(all, hypothesis)
      .map((each) => each.id)
      .filter((each) => shownIds.has(each));
    const rivals = rivalIndex.get(id) ?? [];
    const { dependence, noteIds, ...named } = describedOf(
      observations,
      withAugmentedSixthNamed(hypothesis, all),
    );
    return [
      {
        ...named,
        ...(dependsOn.length > 0 ? { dependsOn } : {}),
        ...(dependence === undefined ? {} : { dependence }),
        ...(rivals.length > 0 ? { rivals } : {}),
        ...(noteIds === undefined ? {} : { noteIds }),
      },
    ];
  });
}

/** The hypothesis as the screen describes it, apart from what it rests on and competes with. */
export function describedOf(
  observations: Observations,
  hypothesis: EngineHypothesis,
  noteIds: readonly number[] = noteIdsOf(hypothesis),
): Omit<Hypothesis, "dependsOn" | "rivals"> {
  const dependence = dependenceOf(hypothesis);
  return {
    id: hypothesis.id,
    layer: layerOf(hypothesis),
    label: labelOf(observations, hypothesis),
    ...shortLabelOf(observations, hypothesis),
    claim: withBeatsWritten(claimOf(observations, hypothesis)),
    pattern: hypothesis.pattern,
    ...(dependence === "All" ? {} : { dependence }),
    ...(noteIds.length > 0 ? { noteIds } : {}),
    ...(hypothesis.kind === "Chord" && hypothesis.behind !== undefined
      ? { offeredBehind: hypothesis.behind.leaderId }
      : {}),
  };
}

/**
 * The row of the screen the hypothesis is shown in. A progression of harmonic functions or a sequence of chords is shown with the Roman numerals
 * it is made of, though the engine works them out with the phrases, and the units the engine groups phrases into have a row of their own.
 */
function layerOf(hypothesis: EngineHypothesis): Layer {
  if (hypothesis.kind === "CadencedGroup") return "Group";
  const isOfNumerals =
    hypothesis.kind === "Progression" || hypothesis.kind === "Sequence";
  return isOfNumerals ? "Function" : hypothesis.layer;
}

/**
 * The label of the hypothesis's bar. A reading of the bass is named as the bass and after its note, as "Bass: C".
 */
function labelOf(
  observations: Observations,
  hypothesis: EngineHypothesis,
): string {
  const note = bassNoteNameOf(observations, hypothesis);
  return note === undefined ? hypothesis.label : `Bass: ${note}`;
}

/** The key a label begins with, as in "C: " or "Am: ". */
const KEY_BEFORE_NUMERAL = /^[^:]+: /;

/**
 * A shorter label for a bar no wider than a note or a beat: the note alone for a reading of the bass,
 * and the numeral without its key for a Roman numeral or a held harmony, whose key the key row shows.
 */
function shortLabelOf(
  observations: Observations,
  hypothesis: EngineHypothesis,
): Pick<Hypothesis, "shortLabel"> {
  const shortLabel =
    hypothesis.kind === "Numeral"
      ? hypothesis.numeral.text
      : hypothesis.kind === "HeldChord"
        ? hypothesis.label.replace(KEY_BEFORE_NUMERAL, "")
        : bassNoteNameOf(observations, hypothesis);
  return shortLabel === undefined ? {} : { shortLabel };
}

/**
 * The hypothesis as a sentence. A reading of the bass names its note as its bar does, without the octave, since it may take in several octaves.
 * A chord offered behind another says what it is beside the chord it lies behind, and names each note of a bass that moves under it.
 * Where several rules offer it, it gives the sentence of the rule that ranks it behind that chord: each sentence speaks of "the likelier chord",
 * and this one's likelier chord is the one the screen draws it beneath.
 */
function claimOf(
  observations: Observations,
  hypothesis: EngineHypothesis,
): string {
  const note = bassNoteNameOf(observations, hypothesis);
  if (note !== undefined)
    return `${note} is the bass note from here until another note takes over.`;
  if (hypothesis.kind !== "Chord" || hypothesis.behind === undefined)
    return hypothesis.claim;
  const own = movingBassClaimOf(observations, hypothesis) ?? hypothesis.claim;
  return `${own} ${BEHIND_CLAIMS[hypothesis.behind.rule] ?? BEHIND_CLAIM}`;
}

/**
 * What a chord offered behind a likelier chord is, by the rule that offers it, as the screen says it beside the chord's own claim.
 * Only the first three are the likelier chord's own notes heard again; the others are other chords the music could be heard as.
 */
const BEHIND_CLAIMS: Readonly<Record<string, string>> = {
  earlierBeat:
    "From this stronger beat on, every note belongs to this chord or resolves into it, unless it is a bass note held beneath it.",
  loneBeat:
    "It is a second hearing of the chord that follows, as if it began on this note, which is struck alone and already belongs to it.",
  oldChordThroughBeat:
    "It is a second hearing of these notes, as if the chord before were held until the new chord's notes arrive.",
  cutAtEarlierBeat:
    "The likelier chord can be heard from this stronger beat, but its own notes arrive only later, so the chord before may still be sounding until then.",
  oldChordThroughLeap:
    "The note leapt to here can be heard as a decoration that steps back into the chord before, so that chord may still be sounding.",
  oneFunction:
    "The same notes can be heard as this chord or as the likelier one, and the two chords do the same job in the key.",
  loneLine:
    "Only one note is struck at the start of the beat, and this chord is one that note could belong to.",
  loneLeadingTone:
    "Only the leading tone is struck at the start of the beat, and this chord, which leads to the tonic as the dominant does, is one that note could belong to.",
  oneMember:
    "At the start of the beat only the bass belongs to this chord, and the notes above it move by step into it.",
  rootAndSeventh:
    "Its root and its seventh sound here, and those two notes can stand for the whole chord.",
  dominantSeventh:
    "The likelier chord's notes are the upper notes of this seventh chord, and its root is heard close by.",
  arpeggiatedSeventh:
    "Its root is played on a stronger beat just before, and the likelier chord's notes are its upper notes, so the notes from that beat on can be heard as this one seventh chord, played one note at a time.",
  seventhFromTriad:
    "The likelier chord's notes are the upper notes of this seventh chord, and its root sounds with them or arrives just after, so the notes can be heard as one seventh chord. It lasts as long as the notes that follow are its own or only decorate them.",
  withoutDissonance:
    "It leaves out one of the likelier chord's notes, hearing that note as a decoration that moves on by step.",
  triadBeforeSeventh:
    "The likelier chord's seventh only comes in later, so the notes can also be heard as this chord, with the seventh passing through as a decoration.",
  embellishingChord:
    "Each of its notes either moves on by step or is held over from the likelier chord, so it can be heard as a brief chord passing by while the likelier chord sounds.",
  augmentedSixth:
    "The bass at the start of the measure and the note an augmented sixth above it make this chord, even after the bass has stopped sounding.",
  arpeggiatedAugmentedSixth:
    "Its notes are played one after another in a single line from here, and once both notes of its augmented sixth have been heard, the whole line can be heard as this one chord.",
  setAside:
    "The notes heard here fit this chord as well as the likelier one, so it stays a way of hearing them.",
  setAsideAsManyNotes:
    "As many of the notes heard here belong to this chord as to the likelier one, so it can be heard as a chord of its own within it.",
  heldBass:
    "The bass is held on from the chord before, and the notes above it make this chord, so it can be heard as a chord over a held bass note.",
};
const BEHIND_CLAIM =
  "It is another way of hearing the music where the likelier chord sounds.";

function bassNoteNameOf(
  observations: Observations,
  hypothesis: EngineHypothesis,
): string | undefined {
  const note =
    hypothesis.kind === "Bass"
      ? observations.notes[hypothesis.noteId]
      : undefined;
  return note && nameOf(note.spelling);
}

const LAYERS_RANKED = {
  Bass: "Voice",
  Chord: "Harmony",
  Key: "Key",
  Phrase: "Phrase",
  CadencedGroup: "Group",
} as const;

/** The snapshot's rankings by layer, among the hypotheses shown. */
function rankingsOf(
  snapshot: Snapshot,
  shownIds: ReadonlySet<string>,
): Readonly<Partial<Record<Layer, Ranking>>> {
  const isShown = (id: string) => shownIds.has(id);
  return Object.fromEntries(
    Object.entries(snapshot.rankings).flatMap(([kind, ranking]) =>
      ranking === undefined || !(kind in LAYERS_RANKED)
        ? []
        : [
            [
              LAYERS_RANKED[kind as keyof typeof LAYERS_RANKED],
              shownOf(ranking, isShown),
            ],
          ],
    ),
  );
}

/** The ranking with only the hypotheses shown, on the best path and off it. */
function shownOf(ranking: Ranking, isShown: (id: string) => boolean): Ranking {
  const best = ranking.best.filter((step) => isShown(step.id));
  return {
    ...ranking,
    best,
    alternatives: ranking.alternatives
      .filter((each) => isShown(each.id))
      .map((each) => ({
        ...each,
        detour: detourOf(
          best,
          pathWithDetour(ranking.best, each.detour).filter((step) =>
            isShown(step.id),
          ),
        ),
      })),
  };
}
