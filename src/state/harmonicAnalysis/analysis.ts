/**
 * A harmonic analysis of a passage as it unfolds: what is heard at each musical event,
 * and how each event revises the hypotheses about everything heard so far.
 * What was believed after any event is worked out from the revisions up to it, in `belief.ts`.
 */

import type { Detour } from "#state/harmonicAnalysis/detour.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import type {
  MeasurePlace,
  UnplayedMeasure,
} from "#state/harmonicAnalysis/position.ts";
import type {
  AnalysisRecord,
  EventSnapshot,
} from "#state/harmonicAnalysis/record/analysisRecord.ts";
import type { Rule } from "#state/harmonicAnalysis/rule.ts";
import type { Spelling } from "#state/score/notation.ts";

export type Analysis = Readonly<{
  title: string;
  composer: string;
  /** Which part of the piece the passage is, such as "Measures 1 to 8". */
  excerpt: string;
  musicXml: string;
  firstMeasureNumber: number;
  /** The length of a measure and of a beat, in whole notes. */
  measureLength: number;
  beatLength: number;
  /** The length of the passage, in whole notes. */
  length: number;
  /** The passage's key signature, as its number of sharps, or minus its number of flats, where the analysis was worked out from the notes. */
  keySignatureFifths?: number;
  /** The events in the order they are heard. Event `n` is step `n` of the score. */
  events: readonly MusicalEvent[];
  /**
   * The record the analysis is read from, where the work on the passage reports it event by event (see `analysisRecord.ts`).
   * The analysis reads only what was set by its last event. Read the hypotheses, rankings, likelihoods and snapshots through the functions below.
   */
  record?: AnalysisRecord;
  /** The hypotheses, where the analysis is written out rather than read from a record. Read them through `hypothesesOf`. */
  hypotheses?: readonly Hypothesis[];
  /** The notes of the passage in the order they begin, where the analysis was worked out from them. */
  notes?: readonly AnalysisNote[];
  /**
   * What the engine held after each event, where the analysis was worked out by it and is not read from a record. Read them through `snapshotAt`.
   * The screen reads what a way of hearing expects, and how far each event lies from rest, from the snapshot at the cursor (see `toHearing.ts`).
   */
  snapshots?: readonly Snapshot[];
  /** The measures, where they are not all `measureLength` long from the start, as when the passage begins with a pickup. */
  measures?: readonly MeasurePlace[];
  /** The measures of the score the passage leaves unplayed between the measures it plays, such as a first ending. */
  unplayedMeasures?: readonly UnplayedMeasure[];
  /**
   * The step of the score drawn on the screen at which each event is written, by event, where it is not the event's own index,
   * as when the score repeats music that the passage takes once.
   */
  scoreSteps?: readonly number[];
  /** Experts' analyses of the whole passage, for comparing with the readings, where the passage comes with them. */
  experts?: readonly ExpertReading[];
}>;

/** One expert's Roman numerals for the passage, each over the stretch it labels, in whole notes from the start of the passage. */
export type ExpertReading = Readonly<{
  name: string;
  labels: readonly ExpertLabel[];
}>;

/** A label as the expert wrote it, such as "V6", with the key it is in, its measure and beat as the expert numbers them, and its stretch. */
export type ExpertLabel = Readonly<{
  numeral: string;
  key: string;
  measure: number;
  beat: number;
  start: number;
  end: number;
}>;

/** A note of the passage. Times are in whole notes from the start of the passage. */
export type AnalysisNote = Readonly<{
  id: number;
  midi: number;
  spelling: Spelling;
  onset: number;
  end: number;
  /** The event at which the note begins. */
  eventIndex: number;
  /** The id of the first note of the melodic line the note belongs to, which names the line. */
  lineId: number;
}>;

export type Dependence = "All" | "Any" | "Suggested";

/** A moment at which something new is heard, and what it changes. */
export type MusicalEvent = Readonly<{
  /** When the event is heard, in whole notes from the start of the passage. */
  onset: number;
  /** What is heard, described without interpreting it. */
  heard: string;
  /**
   * Whether the event is the end of the music, which an analysis worked out by the engine has after its last note, at the time the last note stops.
   * Its analysis is the passage as heard once the music has stopped.
   */
  isEnd?: true;
  revisions: readonly Revision[];
  /** How the hypotheses of each ranked layer rank after the event, where the analysis ranks them. */
  rankings?: Readonly<Partial<Record<Layer, Ranking>>>;
  /**
   * How likely each live hypothesis is next to its rivals after the event, by id, from 0 to 1, where the analysis works it out.
   * The number is a measure for comparing hypotheses, not a probability.
   */
  likelihoods?: ReadonlyMap<string, number>;
  /**
   * What a hypothesis rests on after the event, by id, where that differs from the hypothesis's own `dependsOn`.
   * A hypothesis may come to rest on other hypotheses as the music goes on, as a Roman numeral does when its key is heard to begin elsewhere.
   */
  dependsOn?: ReadonlyMap<string, readonly string[]>;
}>;

/** How the hypotheses of one layer rank against each other: those on the best path through the music so far, and the others. */
export type Ranking = Readonly<{
  /** The hypotheses on the best path, in order. */
  best: readonly Segment[];
  /** The hypotheses off the best path, least far behind first. */
  alternatives: readonly Alternative[];
  /** How far behind the best path a hypothesis may fall before the analysis sets it aside, in the units of a shortfall. */
  margin: number;
  /**
   * How far behind the best path each hypothesis falls at each place in its span, by id, where the layer's hypotheses may be left anywhere in their spans, as keys may.
   * Elsewhere a hypothesis falls behind by its single shortfall wherever it lies. Read it through `shortfallByPlace.ts`.
   */
  shortfallsByPlace?: ReadonlyMap<string, readonly ShortfallRun[]>;
}>;

/** A stretch of events, from `from` up to `to`, over which a hypothesis falls behind the best path by the same shortfall. */
export type ShortfallRun = Readonly<{
  from: number;
  to: number;
  shortfall: number;
}>;

/**
 * A hypothesis off the best path, with how far the best path through it falls behind the best one,
 * and that path as where it parts from the best path (see `pathWithDetour`).
 */
export type Alternative = Readonly<{
  id: string;
  shortfall: number;
  detour: Detour;
}>;

/** A hypothesis as a path takes it in: from one event up to another, which may come before the hypothesis's own span ends, as when a key gives way to another. */
export type Segment = Readonly<{ id: string; from: number; to: number }>;

/**
 * The kinds of hypothesis, from the role of a single note to the shape of a phrase.
 * `Function` is a harmony's role in a key, written as a Roman numeral.
 * `Group` holds the units above the phrase: phrases grouped up to a strong cadence, and the music that follows such a cadence.
 */
export type Layer =
  | "Melody"
  | "Voice"
  | "Harmony"
  | "Function"
  | "Key"
  | "Cadence"
  | "Group"
  | "Phrase";

/** The layers in the order the screen draws their rows, from the top. */
export const layers: readonly Layer[] = [
  "Melody",
  "Voice",
  "Harmony",
  "Function",
  "Key",
  "Cadence",
  "Group",
  "Phrase",
];

/** One way of hearing part of the passage. It is proposed by an `Emergence` revision and is no part of the analysis before that. */
export type Hypothesis = Readonly<{
  id: string;
  layer: Layer;
  /** A few characters to show on the timeline, such as a chord symbol or a Roman numeral. */
  label: string;
  /** A shorter label for a bar too narrow for `label`, where the hypothesis has one, such as the note alone for a reading of the bass. */
  shortLabel?: string;
  /** The hypothesis as a full sentence. */
  claim: string;
  /** The hypotheses this one takes for granted, unless an event says otherwise (see `groundIdsAt`). */
  dependsOn?: readonly string[];
  /**
   * How the hypothesis needs those in `dependsOn`: every one of them (the default), any one of them,
   * or none, where they only suggested it.
   */
  dependence?: Dependence;
  /** The hypotheses that cannot hold together with this one. The relation holds in both directions, whichever side lists it. */
  rivals?: readonly string[];
  /** A hypothesis whose span this one always has, such as the harmony whose function it names. */
  sharesSpanWith?: string;
  /** The catalog pattern the hypothesis is an instance of, with its definition and source, when the analysis names one. */
  pattern?: Pattern;
  /** The notes the hypothesis is about, by id: a chord's members, an embellishing tone's note, or the note in the bass. */
  noteIds?: readonly number[];
  /**
   * For a chord offered behind another, the id of the chord it ranks behind: the offered chord is another reading of the music that chord spans,
   * less likely than it, and it may begin earlier.
   */
  offeredBehind?: string;
}>;

/**
 * Where a hypothesis stands in the analysis. It is `Live` while it takes part.
 * It is `SetAside` while its rivals account for the music much better, or while what it rests on is set aside, and may become live again.
 * It is `RuledOut` once the notes can no longer meet its pattern's definition.
 */
export type Standing = "Live" | "SetAside" | "RuledOut";

/** A stretch of the passage, in whole notes from its start. A span with no end is still going on at the latest event heard. */
export type Span = Readonly<{ start: number; end: number | undefined }>;

/**
 * How a revision changes a hypothesis. `Strengthening` and `Weakening` say that it became likelier or less likely next to its rivals.
 * `FitGain` and `FitLoss` say that the notes meet more or fewer of the conditions of its pattern, whatever that does to its likelihood.
 * `Boundary` places the end of a span that was still going on, and `Closure` rules a hypothesis out because the notes can no longer meet its definition.
 * The other kinds are those of the specification this prototype follows.
 */
export type RevisionKind =
  | "Emergence"
  | "Strengthening"
  | "Weakening"
  | "FitGain"
  | "FitLoss"
  | "Reclassification"
  | "Resegmentation"
  | "Recontextualization"
  | "Recovery"
  | "Boundary"
  | "Closure";

/** A change to one hypothesis, made when an event is heard. */
export type Revision = Readonly<{
  hypothesisId: string;
  kind: RevisionKind;
  /** The hypothesis's span from now on, when the revision sets or changes it. */
  span?: Span;
  /** The hypothesis's standing once the revision is made, when the analysis states it rather than leaving it to the weights of the evidence. */
  standing?: Standing;
  /** The share of its pattern's defining conditions that the notes meet once the revision is made, from 0 to 1, when the analysis works it out. */
  fit?: number;
  evidence: readonly Evidence[];
}>;

/**
 * One reason for a revision: a finding weighed by hand, a condition of the hypothesis's pattern that the notes meet or fail,
 * or a finding about the hypothesis's rivals or about what it rests on.
 * Unless the analysis works out likelihoods at each event, a hypothesis's likelihood is the sum of the weights of all its evidence so far, kept between 0 and 1.
 */
export type Evidence = Weighed | Condition | Finding;

export type Weighed = Readonly<{
  kind: "Weighed";
  rule: Rule;
  weight: number;
  /** What the rule found in this passage. */
  note: string;
  /** The hypothesis whose own change this evidence follows from, when it is not found in the notes directly. */
  via?: string;
}>;

export type Condition = Readonly<{
  kind: "Condition";
  /** The condition, in the words of the pattern's definition as the analysis checks it. */
  condition: string;
  isMet: boolean;
  /** Whether the condition, not met so far, may still turn out to be met as more of the music is heard. */
  isPending?: boolean;
  /** The hypothesis through which the condition bears on this one, when it is not found in the notes directly. */
  via?: string;
}>;

/** What the analysis found when it compared the hypothesis with its rivals, or looked at what the hypothesis rests on. */
export type Finding = Readonly<{
  kind: "Finding";
  /** The finding as a full sentence that is true of the passage. */
  finding: string;
  /** The hypothesis whose own change this finding follows from, when it is not found in the notes directly. */
  via?: string;
}>;

/** The hypotheses shown, in the order they were proposed, each as described after the analysis's last event. */
export function hypothesesOf(analysis: Analysis): readonly Hypothesis[] {
  const { record } = analysis;
  if (record === undefined) return analysis.hypotheses ?? [];
  const known = hypothesisLists.get(analysis);
  if (known !== undefined) return known;
  const found = [...record.idsShownBy(lastEventOf(analysis))].flatMap(
    (id) => hypothesisOf(analysis, id) ?? [],
  );
  hypothesisLists.set(analysis, found);
  return found;
}

const hypothesisLists = new WeakMap<Analysis, readonly Hypothesis[]>();

/** The hypothesis as described after the analysis's last event, with what it rests on then. */
export function hypothesisOf(
  analysis: Analysis,
  id: string,
): Hypothesis | undefined {
  const index = hypothesisIndexOf(analysis);
  if (index.has(id) || analysis.record === undefined) return index.get(id);
  const found = recordedHypothesisOf(
    analysis.record,
    lastEventOf(analysis),
    id,
  );
  if (found !== undefined) index.set(id, found);
  return found;
}

/** The analysis's hypotheses by id: all of them for a written analysis, and those asked for so far for one read from a record. */
const hypothesisIndexes = new WeakMap<Analysis, Map<string, Hypothesis>>();

function hypothesisIndexOf(analysis: Analysis): Map<string, Hypothesis> {
  const known = hypothesisIndexes.get(analysis);
  if (known !== undefined) return known;
  const found = new Map(
    (analysis.hypotheses ?? []).map((hypothesis) => [
      hypothesis.id,
      hypothesis,
    ]),
  );
  hypothesisIndexes.set(analysis, found);
  return found;
}

/**
 * The hypothesis as described after the given event, where the analysis is read from a record, with what it rests on then.
 * A written analysis describes each hypothesis once, as `hypothesisOf` gives it.
 */
export function hypothesisAt(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): Hypothesis | undefined {
  const { record } = analysis;
  if (record === undefined) return hypothesisOf(analysis, id);
  return recordedHypothesisOf(
    record,
    Math.min(eventIndex, lastEventOf(analysis)),
    id,
  );
}

function recordedHypothesisOf(
  record: AnalysisRecord,
  eventIndex: number,
  id: string,
): Hypothesis | undefined {
  const described = record.describedAt(id, eventIndex);
  const dependsOn = record.groundIdsAt(id, eventIndex);
  return described && dependsOn.length > 0
    ? { ...described, dependsOn }
    : described;
}

/** The ids of the hypotheses that cannot hold together with the given one, as found by the analysis's last event. */
export function rivalIdsOf(analysis: Analysis, id: string): readonly string[] {
  const { record } = analysis;
  if (record !== undefined) return record.rivalIdsBy(id, lastEventOf(analysis));
  return rivalIndexOf(analysis).get(id) ?? [];
}

/**
 * The ids of the hypotheses found competing with the given one by the given event, where the analysis says when each was found,
 * and otherwise all of them, as `rivalIdsOf` gives them.
 */
export function rivalIdsBy(
  analysis: Analysis,
  id: string,
  eventIndex: number,
): readonly string[] {
  const { record } = analysis;
  if (record === undefined) return rivalIdsOf(analysis, id);
  return record.rivalIdsBy(id, Math.min(eventIndex, lastEventOf(analysis)));
}

const rivalIndexes = new WeakMap<
  Analysis,
  ReadonlyMap<string, readonly string[]>
>();

/** Every hypothesis's rivals in a written analysis, both those it lists and those that list it, worked out once for the analysis. */
function rivalIndexOf(
  analysis: Analysis,
): ReadonlyMap<string, readonly string[]> {
  const known = rivalIndexes.get(analysis);
  if (known !== undefined) return known;
  const index = new Map<string, Set<string>>();
  const add = (from: string, to: string) =>
    index.set(from, (index.get(from) ?? new Set()).add(to));
  for (const hypothesis of analysis.hypotheses ?? [])
    for (const rival of hypothesis.rivals ?? []) {
      add(hypothesis.id, rival);
      add(rival, hypothesis.id);
    }
  const found = new Map([...index].map(([id, ids]) => [id, [...ids]] as const));
  rivalIndexes.set(analysis, found);
  return found;
}

/**
 * The ids of the hypotheses that the given one takes for granted after the given event, or after the analysis's last event if it ends sooner.
 * In an analysis read from a record, a hypothesis takes nothing for granted before it is proposed.
 */
export function groundIdsAt(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly string[] {
  const { record } = analysis;
  if (record !== undefined)
    return record.groundIdsAt(id, Math.min(eventIndex, lastEventOf(analysis)));
  return (
    analysis.events[eventIndex]?.dependsOn?.get(id) ??
    hypothesisOf(analysis, id)?.dependsOn ??
    []
  );
}

/**
 * The chords a chord offered behind others is offered behind after the given event, by id: the chords it takes for granted then,
 * or where it takes none for granted, the chord it ranks behind. None for any other hypothesis.
 */
export function leaderIdsAt(
  analysis: Analysis,
  eventIndex: number,
  hypothesis: Hypothesis,
): readonly string[] {
  if (hypothesis.offeredBehind === undefined) return [];
  const grounds = groundIdsAt(analysis, eventIndex, hypothesis.id);
  return grounds.length > 0 ? grounds : [hypothesis.offeredBehind];
}

/**
 * The ids of the hypotheses that take the given one for granted after the given event, in the order they were proposed.
 * In an analysis read from a record, these are only hypotheses proposed by then.
 */
export function dependentIdsAt(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly string[] {
  const { record } = analysis;
  if (record !== undefined)
    return record.dependentIdsAt(
      id,
      Math.min(eventIndex, lastEventOf(analysis)),
    );
  return hypothesesOf(analysis)
    .map((hypothesis) => hypothesis.id)
    .filter((each) => groundIdsAt(analysis, eventIndex, each).includes(id));
}

/** How the hypotheses of each ranked layer rank after the event, among the hypotheses shown by then, where the analysis ranks them. */
export function rankingsAt(
  analysis: Analysis,
  eventIndex: number,
): Readonly<Partial<Record<Layer, Ranking>>> | undefined {
  const { record } = analysis;
  if (record === undefined) return analysis.events[eventIndex]?.rankings;
  return isHeard(analysis, eventIndex)
    ? record.rankingsAt(eventIndex)
    : undefined;
}

/** How likely each live hypothesis is next to its rivals after the event, by id, where the analysis works it out. */
export function likelihoodsAt(
  analysis: Analysis,
  eventIndex: number,
): ReadonlyMap<string, number> | undefined {
  return analysis.events[eventIndex]?.likelihoods;
}

/** What the engine held after the event, where the analysis was worked out by it. */
export function snapshotAt(
  analysis: Analysis,
  eventIndex: number,
): EventSnapshot | undefined {
  const { record } = analysis;
  if (record === undefined) return analysis.snapshots?.[eventIndex];
  return isHeard(analysis, eventIndex)
    ? record.snapshotAt(eventIndex)
    : undefined;
}

/** Whether the analysis was worked out by the engine, and so holds what it held after each event. */
export function hasSnapshots(analysis: Analysis): boolean {
  return analysis.record !== undefined || analysis.snapshots !== undefined;
}

function lastEventOf(analysis: Analysis): number {
  return analysis.events.length - 1;
}

function isHeard(analysis: Analysis, eventIndex: number): boolean {
  return eventIndex >= 0 && eventIndex <= lastEventOf(analysis);
}
