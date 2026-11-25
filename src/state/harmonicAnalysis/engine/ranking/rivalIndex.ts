/**
 * Which hypotheses compete with which. Two hypotheses are rivals if they competed at any event while both were still possible,
 * so that hypotheses the notes later set aside, or whose spans later shrank apart, stay rivals at the events where they clashed.
 * A hypothesis never competes with one it rests on, directly or through others, as a cadential six-four rests on the chords it joins.
 * A cadence competes with every phrase that divides the music otherwise than the phrases it ends.
 * A progression that begins on the tonic another ends on follows it, and does not compete with it.
 */
import { finished, type Steps } from "#core/steps.ts";
import {
  type Hypothesis,
  isLive,
  overlaps,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** The rivals of each shown hypothesis, given the hypotheses after each event, leaving out those not shown. */
export function rivalIndexOf(
  hypothesesByEvent: readonly ReadonlyMap<string, Hypothesis>[],
  shownIds: ReadonlySet<string>,
): ReadonlyMap<string, readonly string[]> {
  return finished(rivalIndexInSteps(hypothesesByEvent, shownIds));
}

/** The same rivals worked out one event at a time. */
export function* rivalIndexInSteps(
  hypothesesByEvent: readonly ReadonlyMap<string, Hypothesis>[],
  shownIds: ReadonlySet<string>,
): Steps<ReadonlyMap<string, readonly string[]>> {
  const index = new Map([...shownIds].map((id) => [id, new Set<string>()]));
  for (const hypotheses of hypothesesByEvent) {
    const among = rivalryAmong(hypotheses, sortedOf(hypotheses));
    for (const hypothesis of hypotheses.values()) {
      const rivals = index.get(hypothesis.id);
      if (rivals === undefined || !isLive(hypothesis)) continue;
      for (const rival of rivalIdsOf(among, hypothesis))
        if (shownIds.has(rival)) rivals.add(rival);
    }
    yield;
  }
  return new Map([...index].map(([id, rivals]) => [id, [...rivals]]));
}

/**
 * The hypotheses after one event, sorted for finding rivals: the live ones by layer and every embellishing tone by its note,
 * each list in the order of the hypotheses themselves.
 */
export type Sorted = Readonly<{
  liveByLayer: ReadonlyMap<string, readonly Hypothesis[]>;
  embellishmentsOf: (noteId: number) => readonly Hypothesis[];
}>;

/** What the rivals of a hypothesis after one event are found among. */
export type Rivalry = Readonly<{
  sorted: Sorted;
  /** The live phrases that only group the music, as cadences are weighed against. */
  phrases: readonly Hypothesis[];
  groundsOf: (id: string) => ReadonlySet<string>;
}>;

/** What the rivals are found among, given the hypotheses after the event and those hypotheses sorted. */
export function rivalryAmong(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  sorted: Sorted,
): Rivalry {
  const phrases = (sorted.liveByLayer.get("Phrase") ?? []).filter(isBarePhrase);
  return { sorted, phrases, groundsOf: groundsFinder(hypotheses) };
}

/** The ids of the hypotheses that compete with the live one given after the event, leaving out those it rests on or that rest on it. */
export function rivalIdsOf(
  rivalry: Rivalry,
  hypothesis: Hypothesis,
): readonly string[] {
  return [
    ...rivalsOf(rivalry.sorted, hypothesis),
    ...phrasesAgainst(rivalry.phrases, hypothesis),
  ].filter((rival) => !isEitherGround(rivalry, hypothesis.id, rival));
}

/** Whether `rivalIdsOf` finds the other hypothesis among the rivals of the live one given, without finding all of them. */
export function isRivalOf(
  rivalry: Rivalry,
  hypothesis: Hypothesis,
  other: Hypothesis,
): boolean {
  const isFound =
    competes(hypothesis, other) ||
    phrasesAgainst(rivalry.phrases, hypothesis).includes(other.id);
  return isFound && !isEitherGround(rivalry, hypothesis.id, other.id);
}

function isEitherGround(rivalry: Rivalry, id: string, other: string) {
  const { groundsOf } = rivalry;
  return groundsOf(id).has(other) || groundsOf(other).has(id);
}

function sortedOf(hypotheses: ReadonlyMap<string, Hypothesis>): Sorted {
  const liveByLayer = new Map<string, Hypothesis[]>();
  const embellishmentsByNote = new Map<number, Hypothesis[]>();
  for (const each of hypotheses.values()) {
    if (isLive(each)) listIn(liveByLayer, each.layer).push(each);
    if (each.kind === "Embellishment")
      listIn(embellishmentsByNote, each.noteId).push(each);
  }
  return {
    liveByLayer,
    embellishmentsOf: (noteId) => embellishmentsByNote.get(noteId) ?? [],
  };
}

export function listIn<K>(lists: Map<K, Hypothesis[]>, key: K): Hypothesis[] {
  const found = lists.get(key);
  if (found !== undefined) return found;
  const created: Hypothesis[] = [];
  lists.set(key, created);
  return created;
}

/** For a hypothesis by id, the ids of all it rests on, directly or through others, each worked out once. */
function groundsFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (id: string) => ReadonlySet<string> {
  const known = new Map<string, Set<string>>();
  const groundsOf = (id: string): ReadonlySet<string> => {
    const found = known.get(id);
    if (found !== undefined) return found;
    const grounds = new Set<string>();
    known.set(id, grounds);
    for (const ground of hypotheses.get(id)?.restsOn ?? []) {
      grounds.add(ground);
      for (const further of groundsOf(ground)) grounds.add(further);
    }
    return grounds;
  };
  return groundsOf;
}

/**
 * The phrases a cadence cannot be heard with: those that do not end with it and overlap every phrase that does.
 * A cadence is the end of a phrase, so hearing it means hearing one of the phrases it ends.
 */
function phrasesAgainst(
  phrases: readonly Hypothesis[],
  hypothesis: Hypothesis,
): readonly string[] {
  if (hypothesis.kind !== "Cadence") return [];
  const endsWith = (phrase: Hypothesis) =>
    phrase.kind === "Phrase" && phrase.cadenceIds.includes(hypothesis.id);
  const own = phrases.filter(endsWith);
  if (own.length === 0) return [];
  return phrases
    .filter(
      (other) =>
        !endsWith(other) && own.every((phrase) => overlap(phrase, other)),
    )
    .map((other) => other.id);
}

function overlap(first: Hypothesis, second: Hypothesis): boolean {
  const endsAfter = (span: Hypothesis, event: number) =>
    span.end === undefined || span.end > event;
  return endsAfter(first, second.start) && endsAfter(second, first.start);
}

/**
 * The hypotheses that compete with this one: those of its layer over the same music, leaving out hypotheses that combine others,
 * and for an embellishing tone, the other roles of its note, including those its next note ruled out.
 */
function rivalsOf(sorted: Sorted, hypothesis: Hypothesis): readonly string[] {
  const candidates =
    hypothesis.kind === "Embellishment"
      ? sorted.embellishmentsOf(hypothesis.noteId)
      : (sorted.liveByLayer.get(hypothesis.layer) ?? []);
  return candidates
    .filter((other) => competes(hypothesis, other))
    .map((other) => other.id);
}

/** Whether the other hypothesis is among those that compete with this one, as `rivalsOf` finds them. */
function competes(hypothesis: Hypothesis, other: Hypothesis): boolean {
  if (other.id === hypothesis.id) return false;
  if (hypothesis.kind === "Embellishment")
    return other.kind === "Embellishment" && other.noteId === hypothesis.noteId;
  const isOverSameMusic =
    isLive(other) &&
    other.layer === hypothesis.layer &&
    overlaps(other, hypothesis);
  if (!isOverSameMusic) return false;
  // A pedal point is a reading of the bass beneath the chords, so it competes only with other pedals, not with the embellishing tones above it.
  if (hypothesis.kind === "Pedal" || other.kind === "Pedal")
    return hypothesis.kind === other.kind;
  // A unit grouping phrases divides the music at a higher level than a phrase or a progression, so it competes only with other such units.
  if (hypothesis.kind === "CadencedGroup" || other.kind === "CadencedGroup")
    return hypothesis.kind === other.kind;
  if (isFollowedBy(hypothesis, other) || isFollowedBy(other, hypothesis))
    return false;
  if (isCombined(hypothesis))
    return isBarePhrase(hypothesis) && isBarePhrase(other);
  return !isCombined(other);
}

/**
 * Whether the second progression begins on the tonic chord the first ends on.
 * The two follow each other rather than compete, since most tonal music is heard as a series of such progressions,
 * each returning to the tonic, which may then be followed by any chord (Burstein and Straus, p. 117; Kostka, Payne and Almén, p. 99).
 */
function isFollowedBy(first: Hypothesis, second: Hypothesis): boolean {
  return (
    first.kind === "Progression" &&
    second.kind === "Progression" &&
    first.restsOn.at(-1) === second.restsOn[0]
  );
}

/**
 * Whether the hypothesis combines others, as a succession, a figure or a phrase does.
 * Such a hypothesis conflicts with others only through the hypotheses it rests on, except that phrases over the same music divide it differently and so compete.
 */
function isCombined(hypothesis: Hypothesis): boolean {
  return ["Succession", "Figure", "Phrase"].includes(hypothesis.kind);
}

export function isBarePhrase(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "Phrase" &&
    ["phrase", "phrase-begun"].includes(hypothesis.pattern.id)
  );
}
