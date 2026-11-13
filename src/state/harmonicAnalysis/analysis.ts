/**
 * A harmonic analysis of a piece as it unfolds: what is heard at each musical event,
 * and how each event revises the interpretations of everything heard so far.
 * What was believed after any event is worked out from the revisions up to it, in `belief.ts`.
 */
import type { TimedMeasure } from "#state/harmonicAnalysis/position.ts";
import type { Rule } from "#state/harmonicAnalysis/rule.ts";

export type Analysis = Readonly<{
  /** The written measures the analysis covers, in the order of the score. */
  measures: readonly TimedMeasure[];
  /** The length of the music, in whole notes. */
  length: number;
  /** The events in the order they are written, each later in the music than the one before. */
  events: readonly MusicalEvent[];
  hypotheses: readonly Hypothesis[];
}>;

/** A moment at which something new is heard, and what it changes. */
export type MusicalEvent = Readonly<{
  /** When the event is heard, in whole notes from the start of the music. */
  onset: number;
  /** What is heard, described without interpreting it. */
  heard: string;
  revisions: readonly Revision[];
}>;

/**
 * The kinds of interpretation, from the role of a single note to the shape of a phrase.
 * `Function` is a harmony's role in a key, written as a Roman numeral.
 */
export type Layer =
  | "Melody"
  | "Harmony"
  | "Function"
  | "Key"
  | "Cadence"
  | "Phrase";

export const layers: readonly Layer[] = [
  "Melody",
  "Harmony",
  "Function",
  "Key",
  "Cadence",
  "Phrase",
];

/** One way of hearing part of the music. It is proposed by an `Emergence` revision and is no part of the analysis before that. */
export type Hypothesis = Readonly<{
  id: string;
  layer: Layer;
  /** A few characters to show on the timeline, such as a chord symbol or a Roman numeral. */
  label: string;
  /** The interpretation as a full sentence. */
  claim: string;
  /** The hypotheses this one takes for granted. */
  dependsOn?: readonly string[];
  /** The hypotheses that cannot hold together with this one. The relation holds in both directions, whichever side lists it. */
  rivals?: readonly string[];
  /** A hypothesis whose span this one always has, such as the harmony whose function it names. */
  sharesSpanWith?: string;
}>;

/** A stretch of the music, in whole notes from its start. A span with no end is still going on at the latest event heard. */
export type Span = Readonly<{ start: number; end: number | undefined }>;

/**
 * How a revision changes a hypothesis. `Boundary` places the end of a span that was still going on.
 * The other kinds are those of the specification this prototype follows.
 */
export type RevisionKind =
  | "Emergence"
  | "Strengthening"
  | "Weakening"
  | "Reclassification"
  | "Resegmentation"
  | "Recontextualization"
  | "Recovery"
  | "Boundary";

/** A change to one hypothesis, made when an event is heard. */
export type Revision = Readonly<{
  hypothesisId: string;
  kind: RevisionKind;
  /** The hypothesis's span from now on, when the revision sets or changes it. */
  span?: Span;
  evidence: readonly Evidence[];
}>;

/** One reason for a revision. A hypothesis's support is the sum of the weights of all its evidence so far, kept between 0 and 1. */
export type Evidence = Readonly<{
  rule: Rule;
  weight: number;
  /** What the rule found in this passage. */
  note: string;
  /** The hypothesis whose own change this evidence follows from, when it is not found in the notes directly. */
  via?: string;
}>;

/** The hypotheses of an analysis by id. */
export function hypothesesOf(
  analysis: Analysis,
): ReadonlyMap<string, Hypothesis> {
  return linksOf(analysis).hypotheses;
}

export function hypothesisOf(
  analysis: Analysis,
  id: string,
): Hypothesis | undefined {
  return linksOf(analysis).hypotheses.get(id);
}

/** The ids of the hypotheses that cannot hold together with the given one. */
export function rivalIdsOf(analysis: Analysis, id: string): readonly string[] {
  return linksOf(analysis).rivalIds.get(id) ?? [];
}

/** The ids of the hypotheses that take the given one for granted. */
export function dependentIdsOf(
  analysis: Analysis,
  id: string,
): readonly string[] {
  return linksOf(analysis).dependentIds.get(id) ?? [];
}

/**
 * A name for the group of hypotheses the given one is tied to, directly or through others, by depending on them or competing with them.
 * Whether a hypothesis belongs to a reading never turns on a hypothesis outside its group.
 */
export function groupOf(analysis: Analysis, id: string): string {
  return linksOf(analysis).groups.get(id) ?? id;
}

type Links = Readonly<{
  hypotheses: ReadonlyMap<string, Hypothesis>;
  rivalIds: ReadonlyMap<string, readonly string[]>;
  dependentIds: ReadonlyMap<string, readonly string[]>;
  /** For each hypothesis, the id of one hypothesis that stands for its group. */
  groups: ReadonlyMap<string, string>;
}>;

const linksByAnalysis = new WeakMap<Analysis, Links>();

/** The hypotheses of an analysis by id, with their links in both directions. They are worked out once for an analysis and kept. */
function linksOf(analysis: Analysis): Links {
  const known = linksByAnalysis.get(analysis);
  if (known) return known;
  const rivalIds = new Map<string, string[]>();
  const dependentIds = new Map<string, string[]>();
  for (const { id, rivals = [], dependsOn = [] } of analysis.hypotheses) {
    for (const rival of rivals) {
      addOnce(rivalIds, id, rival);
      addOnce(rivalIds, rival, id);
    }
    for (const ground of dependsOn) addOnce(dependentIds, ground, id);
  }
  const links = {
    hypotheses: new Map(
      analysis.hypotheses.map((hypothesis) => [hypothesis.id, hypothesis]),
    ),
    rivalIds,
    dependentIds,
    groups: groupsOf(analysis.hypotheses),
  };
  linksByAnalysis.set(analysis, links);
  return links;
}

function addOnce(lists: Map<string, string[]>, key: string, id: string) {
  const list = lists.get(key);
  if (list === undefined) lists.set(key, [id]);
  else if (!list.includes(id)) list.push(id);
}

/** Joins the hypotheses linked by a dependency or a rivalry into groups, and names each group after one of its members. */
function groupsOf(
  hypotheses: readonly Hypothesis[],
): ReadonlyMap<string, string> {
  const parents = new Map<string, string>();
  const rootOf = (id: string): string => {
    let root = id;
    while (parents.has(root)) root = parents.get(root) as string;
    // Pointing every hypothesis on the way straight at the root keeps later lookups short.
    for (let each = id; each !== root; ) {
      const next = parents.get(each) as string;
      parents.set(each, root);
      each = next;
    }
    return root;
  };
  for (const { id, rivals = [], dependsOn = [] } of hypotheses)
    for (const linked of [...rivals, ...dependsOn]) {
      const [a, b] = [rootOf(id), rootOf(linked)];
      if (a !== b) parents.set(a, b);
    }
  return new Map(hypotheses.map(({ id }) => [id, rootOf(id)]));
}
