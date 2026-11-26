/**
 * The stages of the joint path of chords and the bass: each pairs a chord with a reading of the bass under it, as Temperley ranks
 * two systems that need each other as one, each keeping its own rules, with one rule of how well they fit together (2001, pp. 157–158).
 * A chord is a root, a quality and a span, and its inversion is the member the path's bass gives it at each place, so the inversion may change
 * within the chord's span. The rule of fit is the compatibility of a bass with its chord:
 * - A bass is a member of its chord (Schultz et al., 2018, fn. 5). Where a chord begins, a bass struck there, or taken up there, is one of its members.
 * - Where a bass is struck as the chord begins, the chord is heard over that note, or over one of its pitch class held from before:
 *   Mauch & Dixon take the bass played on a chord's first beat to be the chord's own bass far more often than not (eq. 17),
 *   and Kostka, Payne & Almén tell the real bass by its metric placement (p. 134). Which member it is gives the chord's inversion there.
 *   Another member held from before may still be heard as the bass, as the less usual reading: it costs one change of chord where the chord begins,
 *   as a doubt about a chord does (see `openingDoubts.ts`), so that the struck note is the strong side of a cost rather than a rule.
 * - A bass that arrives later within the chord counts only weakly (Mauch & Dixon, 2010, eq. 18): it costs what a new bass costs,
 *   and a member struck on a beat changes the chord's inversion (see `bassUnder.ts`). The notes an accompaniment plays within a chord fill it in
 *   (Kostka, Payne & Almén, p. 115), so a bass outside the chord costs nothing more.
 * - A chord heard without its third over another member than its root is the less usual reading (see `openingDoubts.ts`),
 *   so the doubts that depend on the bass cost the pair where it begins.
 *   A doubt that the chord after it sets right, such as root-position iii followed by vi, is given back to the path that takes that chord next,
 *   so the doubt stands while the chord is the latest heard.
 * - A bass held on under a chord that does not hold it is a standing doubt about the chord, priced at one change of chord at the chord's start,
 *   unless it is a pedal: the tonic or dominant of a key that may be heard there, which began as a member of the chord before,
 *   or was already held under it, and goes on under the chords above it (Kostka, Payne & Almén, p. 210; Burstein & Straus, p. 286).
 *   A pedal is a non-chord tone that the music explains, so it costs the share of a doubt that a confirmed embellishing tone costs of a note outside the chord.
 * - A six-four over a bass resolves to the root-position dominant on that bass, which falls on the weaker beat (Kostka, Payne & Almén, p. 135),
 *   so the dominant after it is taken up for nothing where the path holds that bass under both.
 * - An augmented sixth chord moves to V or to the tonic six-four (Kostka, Payne & Almén, p. 383), so the six-four over the fifth degree after it costs one change of chord less,
 *   as the resolution of a dominant does (see `resolutionCosts.ts`).
 * The numbers are a measure for comparing rival hypotheses, never shown to the user.
 */
import {
  CHORD_CHANGE,
  CONFIRMED_DECORATION,
} from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

/** A chord as the joint path takes it in. */
export type ChordPart = Readonly<{
  /** The chord's own stage, with its links to the chord before it. */
  stage: Stage;
  /** The pitch classes of its members, the root first. */
  pitchClasses: readonly number[];
  /** What the chord's doubts that depend on its bass cost where it is heard over the bass from the given event (see `openingDoubts.ts`). */
  bassDoubtCostOf?: (bass: BassPart, from: number) => number;
  /** What of the chord's doubts over the bass the given chord sets right, given back to a path that takes it straight after this pair (see `openingDoubts.ts`). */
  doubtSetRightBy?: (bass: BassPart, next: ChordPart) => number;
  /** Whether the chord, in root position, resolves a six-four over its root as a dominant does (see `resolutionCosts.ts`). */
  resolvesSixFour?: (sixFour: ChordPart) => boolean;
  /** Whether the chord, as a six-four, is the tonic six-four the given augmented sixth chord moves to (see `resolutionCosts.ts`). */
  resolvesAugmentedSixth?: (augmentedSixth: ChordPart) => boolean;
}>;

/** A reading of the bass as the joint path takes it in. */
export type BassPart = Readonly<{
  stage: Stage;
  pitchClass: number | undefined;
}>;

/** The chord and the reading of the bass a joint stage pairs; no chord, or no bass, where the music is heard without one. */
export type ChordBassPair = Readonly<{
  chordId: string | undefined;
  bassId: string | undefined;
}>;

type Costs = Readonly<{
  /** What a change of chord costs at the event. */
  changeCostAt: (event: number) => number;
  /** What an event costs a path that gives it no bass. */
  basslessCostAt: (event: number) => number;
  /** What an event costs a path that gives it no chord. */
  chordlessCostAt: (event: number) => number;
  /** Whether the pitch class is the tonic or the dominant of a key that may be heard at the event. */
  isTonicOrDominantAt: (pitchClass: number, event: number) => boolean;
}>;

/**
 * The joint stages: each chord over each reading of the bass where it begins, other than one struck there outside it,
 * and over each reading of the bass that begins later within it. A held member where another is struck costs one change of chord.
 * A chord with no such reading of the bass where it begins is also heard without one, at the cost of an event without a bass.
 * A bass is also heard under no chord, from where it begins and from where each chord ends within it, at the cost of an event without a chord.
 */
export function chordBassStages(
  chords: readonly ChordPart[],
  basses: readonly BassPart[],
  costs: Costs,
): Readonly<{
  stages: readonly Stage[];
  pairs: ReadonlyMap<string, ChordBassPair>;
}> {
  const chordsById = new Map(chords.map((each) => [each.stage.id, each]));
  const bassesById = new Map(basses.map((each) => [each.stage.id, each]));
  const pairs = new Map<string, ChordBassPair>();
  const stages: Stage[] = [];
  const bassStarts = new Set(basses.map((each) => each.stage.start));
  const context = { chordsById, bassesById, pairs, costs, bassStarts };
  const bassCosts = new Map(
    basses.map((each) => [each.stage.id, memoized(each.stage.costAt)]),
  );
  for (const chord of chords) {
    const chordCostAt = memoized(chord.stage.costAt);
    const paired = basses.filter((each) => isPaired(chord, each));
    const struckAtStart = new Set(
      paired.flatMap((each) =>
        each.stage.start === chord.stage.start ? [each.pitchClass] : [],
      ),
    );
    // A bass held from before, where another member is struck as the chord begins, goes against the strong cue of the first beat.
    const isAgainstStruck = (bass: BassPart) =>
      struckAtStart.size > 0 &&
      bass.stage.start < chord.stage.start &&
      !struckAtStart.has(bass.pitchClass);
    const hasBassAtStart = paired.some(
      (each) => each.stage.start <= chord.stage.start,
    );
    for (const bass of [...paired, ...(hasBassAtStart ? [] : [undefined])]) {
      const bassCostAt = bassCosts.get(bass?.stage.id ?? "");
      const start = Math.max(chord.stage.start, bass?.stage.start ?? 0);
      const fitCost =
        bass === undefined
          ? 0
          : (chord.bassDoubtCostOf?.(bass, start) ?? 0) +
            (isAgainstStruck(bass) ? costs.changeCostAt(chord.stage.start) : 0);
      const stage = jointStage(
        chord,
        bass,
        context,
        (event) =>
          chordCostAt(event) +
          (event === start ? fitCost : 0) +
          (bass !== undefined &&
          bassCostAt !== undefined &&
          (bass.stage.end === undefined || event < bass.stage.end)
            ? bassCostAt(event)
            : costs.basslessCostAt(event)),
      );
      pairs.set(stage.id, {
        chordId: chord.stage.id,
        bassId: bass?.stage.id,
      });
      stages.push(stage);
    }
  }
  for (const bass of basses) {
    const bassCostAt = bassCosts.get(bass.stage.id) ?? bass.stage.costAt;
    for (const start of chordlessStartsOf(bass, chords)) {
      const stage = chordlessStage(
        bass,
        start,
        context,
        (event) => bassCostAt(event) + costs.chordlessCostAt(event),
      );
      pairs.set(stage.id, { chordId: undefined, bassId: bass.stage.id });
      stages.push(stage);
    }
  }
  return { stages, pairs };
}

type Context = Readonly<{
  chordsById: ReadonlyMap<string, ChordPart>;
  bassesById: ReadonlyMap<string, BassPart>;
  pairs: ReadonlyMap<string, ChordBassPair>;
  costs: Costs;
  /** The events where a reading of the bass begins, the only places within a chord where a path may leave it for another bass. */
  bassStarts: ReadonlySet<number>;
}>;

/** Whether the bass sounds within the chord's span and, where it is struck as the chord begins, is one of its members. */
function isPaired(chord: ChordPart, bass: BassPart): boolean {
  const { start, end } = chord.stage;
  const isWithin =
    (end === undefined || bass.stage.start < end) &&
    (bass.stage.end === undefined || bass.stage.end > start);
  return isWithin && (bass.stage.start !== start || isMember(chord, bass));
}

function isMember(chord: ChordPart, bass: BassPart): boolean {
  return (
    bass.pitchClass === undefined ||
    chord.pitchClasses.includes(bass.pitchClass)
  );
}

/** Where the bass may be heard under no chord: where it begins, and where a chord ends within it. */
function chordlessStartsOf(
  bass: BassPart,
  chords: readonly ChordPart[],
): ReadonlySet<number> {
  const { start, end } = bass.stage;
  const ends = chords.flatMap(({ stage }) =>
    stage.end !== undefined &&
    stage.end > start &&
    (end === undefined || stage.end < end)
      ? [stage.end]
      : [],
  );
  return new Set([start, ...ends]);
}

function chordlessStage(
  bass: BassPart,
  start: number,
  context: Context,
  costAt: (event: number) => number,
): Stage {
  const isNewBass = bass.stage.start === start;
  return {
    id: `&${bass.stage.id}&${start}`,
    start,
    end: bass.stage.end,
    isLeftAnywhere: true,
    costAt,
    entryCost: isNewBass ? bass.stage.entryCost : 0,
    linkCostAfter: (previousId) => {
      const previous = context.pairs.get(previousId);
      if (previous === undefined) return 0;
      const before = context.chordsById.get(previous.chordId ?? "");
      const isBassKept = isNewBass || previous.bassId === bass.stage.id;
      const isChordLeft =
        previous.chordId === undefined
          ? isNewBass
          : before?.stage.end === start;
      return isBassKept && isChordLeft ? 0 : Number.POSITIVE_INFINITY;
    },
  };
}

function jointStage(
  chord: ChordPart,
  bass: BassPart | undefined,
  context: Context,
  costAt: (event: number) => number,
): Stage {
  const own = chord.stage;
  const start = Math.max(own.start, bass?.stage.start ?? own.start);
  const isNewBass = bass !== undefined && bass.stage.start === start;
  const entryCost = own.entryCost + (isNewBass ? bass.stage.entryCost : 0);
  return {
    id: `${own.id}&${bass?.stage.id ?? ""}`,
    start,
    end: own.end,
    // The bass may give way within the chord, so a path may leave the pair anywhere; the links say where it may go.
    // The chord itself may give way only where its span ends.
    isLeftAnywhere: true,
    isLeftWithinAt: (event) => context.bassStarts.has(event),
    isGapReachedOnlyAtEnd: true,
    costAt,
    entryCost,
    linkCostAfter: (previousId) =>
      linkCost(chord, bass, start, previousId, context),
  };
}

/**
 * What a path pays on top of the entry cost to pass to the pair at its start from the given pair. Within the chord, only the bass may change,
 * to one that begins there, and the change of chord is not paid. Elsewhere the chord before must end there and the chord begin there.
 * The bass may go on, begin there, or be taken up there again where it began earlier, as a bass heard on through a rest may be.
 */
function linkCost(
  chord: ChordPart,
  bass: BassPart | undefined,
  start: number,
  previousId: string,
  { chordsById, bassesById, pairs, costs }: Context,
): number {
  const previous = pairs.get(previousId);
  if (previous === undefined) return 0;
  const before = chordsById.get(previous.chordId ?? "");
  const isNewBass = bass !== undefined && bass.stage.start === start;
  const isSameBass = bass?.stage.id === previous.bassId;
  if (before === undefined) {
    if (
      chord.stage.start !== start ||
      !(isNewBass || isSameBass || bass === undefined)
    )
      return Number.POSITIVE_INFINITY;
    const held = isSameBass ? bassesById.get(bass?.stage.id ?? "") : undefined;
    return held === undefined
      ? 0
      : heldBassCost(undefined, chord, held, start, costs);
  }
  if (before.stage.id === chord.stage.id)
    return isNewBass ? -chord.stage.entryCost : Number.POSITIVE_INFINITY;
  if (before.stage.end !== start || chord.stage.start !== start)
    return Number.POSITIVE_INFINITY;
  const isRetaken = !isNewBass && !isSameBass && bass !== undefined;
  // Only the bass going on may be held into the chord from outside it.
  if (isRetaken && !isMember(chord, bass)) return Number.POSITIVE_INFINITY;
  // A bass that began before the chord, other than the one going on, is taken up again as the chord begins, as a new bass would be.
  const retaken = isRetaken ? bass.stage.entryCost : 0;
  const bassBefore = bassesById.get(previous.bassId ?? "");
  const setRight =
    bassBefore === undefined
      ? 0
      : (before.doubtSetRightBy?.(bassBefore, chord) ?? 0);
  const chordLink =
    retaken -
    setRight +
    (isSixFourResolved(before, bassBefore, chord, bass)
      ? -chord.stage.entryCost
      : (chord.stage.linkCostAfter?.(before.stage.id) ?? 0) -
        (isAugmentedSixthResolved(before, chord, bass) ? CHORD_CHANGE : 0));
  const held = isSameBass ? bassesById.get(bass?.stage.id ?? "") : undefined;
  return (
    chordLink +
    (held === undefined ? 0 : heldBassCost(before, chord, held, start, costs))
  );
}

/** Whether the chord before is a six-four over the path's bass, and the chord the root-position dominant on that bass that resolves it. */
function isSixFourResolved(
  before: ChordPart,
  bassBefore: BassPart | undefined,
  chord: ChordPart,
  bass: BassPart | undefined,
): boolean {
  const fifth = before.pitchClasses[2];
  return (
    fifth !== undefined &&
    bassBefore?.pitchClass === fifth &&
    bass?.pitchClass === fifth &&
    chord.pitchClasses[0] === fifth &&
    (chord.resolvesSixFour?.(before) ?? false)
  );
}

/** Whether the chord before is an augmented sixth chord, and the chord the tonic six-four it moves to, over the fifth in the path's bass. */
function isAugmentedSixthResolved(
  before: ChordPart,
  chord: ChordPart,
  bass: BassPart | undefined,
): boolean {
  return (
    bass?.pitchClass !== undefined &&
    bass.pitchClass === chord.pitchClasses[2] &&
    (chord.resolvesAugmentedSixth?.(before) ?? false)
  );
}

/** What a bass held from the chord before, or from music heard under no chord, costs the chord after it: nothing as a member, a share of a doubt as a pedal, and a doubt otherwise. */
function heldBassCost(
  before: ChordPart | undefined,
  chord: ChordPart,
  held: BassPart,
  start: number,
  costs: Costs,
): number {
  const pitchClass = held.pitchClass;
  if (pitchClass === undefined || chord.pitchClasses.includes(pitchClass))
    return 0;
  // After music heard under no chord, the held bass is taken to have begun as a member of the chord before that.
  const beganAsMember =
    before === undefined ||
    before.pitchClasses.includes(pitchClass) ||
    held.stage.start < before.stage.start;
  const isPedal = beganAsMember && costs.isTonicOrDominantAt(pitchClass, start);
  const doubt = costs.changeCostAt(start);
  return isPedal ? CONFIRMED_DECORATION * doubt : doubt;
}

function memoized(
  costAt: (event: number) => number,
): (event: number) => number {
  const known = new Map<number, number>();
  return (event) => {
    const cost = known.get(event) ?? costAt(event);
    known.set(event, cost);
    return cost;
  };
}
