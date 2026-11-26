/**
 * Opening chord hypotheses. A struck note opens every chord it shares two members with among the notes of its beat,
 * even where an open chord could take it as a member or a decoration: hearing a new chord and hearing the old one decorated are rival hypotheses.
 * A note that a step soon follows in its line may be an ornament, so it does not count toward the members a chord needs to open (Temperley, 2001, pp. 151–52).
 * Any other note sounding within the chord's span must be one of its members, except a bass held into it
 * and a note struck with three of its members as the chord begins, which may be an accented dissonance yet to resolve.
 * No note heard with it may be spelled as another chord's note with a member's sound.
 * A chord already open opens again only once another chord has begun since, or as it began on another root, and then only after its start. A new bass under it is a change of bass on the joint path of chords and the bass,
 * which gives the chord its inversion at each place (see `chordBassStages.ts`), not a new chord.
 * A beat whose notes are all one pitch class, which the chord sounding has as a member, opens no chord: that chord runs through it.
 * Where no chord sounds, because a note outside it ended the chord heard last, such a beat hears that chord again, where the pitch class is one of its members.
 * Once a beat of one pitch class alone has passed, which the chord before it does not hold, the primary triads of the key that hold it open from the beat, as the harmonies a lone line implies.
 * Two pitch classes are enough to open a triad, whichever members they are, since context decides which chord a few notes belong to (Temperley, pp. 140, 148).
 * A seventh chord needs three members, its seventh among them and sounding within its span, except that the dominant seventh chord of the key heard as likeliest is enough from its root and seventh;
 * and a major triad that took its seventh for a decoration, which then falls by step as a seventh resolves, is followed by its dominant seventh chord from that note;
 * a diminished triad of a dominant seventh chord's upper members is heard as that chord too, from where the triad began, once its root is struck within the triad;
 * a ninth chord needs four members, with its seventh and ninth;
 * and an augmented sixth chord three, with its bass and the augmented sixth above it.
 * How usual a reading of its notes a chord is, such as a triad without its root or a six-four without its third, is a price in the ranking (`openingDoubts.ts`),
 * and only the chords whose price over the notes comes within one more change of chord of the cheapest reading's open (p. 159).
 * Where the third then heard of a triad opened without it is the other one, the triad with that third is heard from where the first began.
 * Where a dominant seventh chord over its root resolves as an augmented sixth chord, its bass falling a half step, the German augmented sixth chord of the same notes is heard from where the seventh chord began.
 * The span begins where the beat does, or where the beat's lowest note is struck if that comes later and is not the chord's root,
 * and reaches back before the beat to the earliest of its notes that no chord has as a member, as far as the notes since then let the chord hold.
 * A note of a chord whose members have all sounded is accounted for, so no later chord reaches back to it.
 * A chord missing a member opens only where no chord with all its members heard holds every note it would be heard from,
 * since those notes would only repeat part of that chord (after Schultz et al., 2018, who drop a dyad that a chord beside it contains).
 * Such a chord is held back until the ranking has weighed the chords at the event, and opens if the ranking keeps none of the chords it repeats.
 * Where a chord's span ends, every note struck there can open chords, even one already open over a longer span,
 * so that I–V–I⁶ is heard as three chords as well as one tonic decorated by the notes of V.
 * This holds too where a span's end is moved back, once a decoration in it turns out to be none.
 * Where a six-four's sixth and fourth resolve, the root-position chord on its bass opens there, even where a chord still open would take its notes,
 * and whether the six-four ends there or goes on because the resolving notes pass on down by step:
 * the six-four embellishes that chord, which sounds from where they resolve (Burstein & Straus, pp. 224–25, 235; Kostka, Payne & Almén, pp. 135, 139).
 * Where the notes sounding over a new bass after its dominant resolve by step into the chord on that bass within the measure, that chord opens from where the bass arrived,
 * as the tonic does under the dominant's notes at a cadence (Kostka, Payne & Almén, pp. 195, 198).
 * Where notes are heard that no chord of the analysis's own holds, and a chord offered behind others holds them, that chord opens over them,
 * since every stretch of the music has a chord (Temperley, *Cognition*, p. 147).
 */

import { equals } from "#core/equals.ts";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  firstMemberInBass,
  openingBassUnder,
  withBassesUnder,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  isAbsorbedBy,
  repeatsPartOf,
} from "#state/harmonicAnalysis/engine/layers/chords/chordAbsorption.ts";
import {
  boundedAt,
  endsWhereSixFourResolves,
  isBassAloneUnder,
  type Judgement,
  judgeEvent,
  struckAt,
  suspensionResolutionOf,
} from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import {
  type CopyOverGap,
  copiesOverGaps,
  gapReadingIdOf,
} from "#state/harmonicAnalysis/engine/layers/chords/copiesOverGaps.ts";
import {
  type DecoratedGap,
  decoratedGaps,
  isDecorated,
  isDecoratingChordAfter,
} from "#state/harmonicAnalysis/engine/layers/chords/decoratedGaps.ts";
import { isHeardFromBeatOverItsBass } from "#state/harmonicAnalysis/engine/layers/chords/earlierBeatBass.ts";
import { varianceCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/harmonicVariance.ts";
import {
  firstEventOfBeat,
  type NotesOfBeat,
  notesOfBeat,
} from "#state/harmonicAnalysis/engine/layers/chords/notesOfBeat.ts";
import {
  bassDoubtsOf,
  bassDoubtsSetRight,
  doubtsOf,
  isOverPedal,
} from "#state/harmonicAnalysis/engine/layers/chords/openingDoubts.ts";
import { resolutionCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/resolutionCosts.ts";
import { pedalFinder } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import { isBeatStart } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import { delayingResolutionOf } from "#state/harmonicAnalysis/engine/layers/embellishments/accentedDissonance.ts";
import {
  approachOver,
  type Pending,
} from "#state/harmonicAnalysis/engine/layers/embellishments/decoration.ts";
import {
  firstRestrikeFinder,
  pedalRestrikeFinder,
} from "#state/harmonicAnalysis/engine/layers/embellishments/pedalHypotheses.ts";
import { isPossibleOrnament } from "#state/harmonicAnalysis/engine/layers/embellishments/possibleOrnament.ts";
import { keysHeard } from "#state/harmonicAnalysis/engine/layers/keys/keyLayer.ts";
import {
  bassAt,
  type Heard,
  nextInLine,
  noteOf,
  previousInLine,
  previousInPart,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { soundingBetween } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  nameOf,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { hindsightStart } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import {
  changeCostAt,
  doubtCostOf,
  noteCostOf,
} from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  chordConditions,
  chordId,
  chordsContaining,
  entryOf,
  familyOf,
  memberIndexOf,
  pitchClassesOf,
  spelledMembers,
  symbolOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { motionBetween } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import {
  dominantSeventhOf,
  type Key,
  primaryTriadsOf,
} from "#state/harmonicAnalysis/patterns/key.ts";

/**
 * The chords that open at the latest event, each as judged through the notes of its span so far,
 * and the chords that open where a span's end was placed or moved back at this event.
 * Those that only repeat part of a chord still open are held back, with the ids of the chords they repeat.
 */
export function openedChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
  keyHeard?: string,
  chordPath: readonly Segment[] = [],
): Readonly<{
  opened: readonly Judgement[];
  heldBack: readonly Readonly<{
    judged: Judgement;
    repeatedIds: readonly string[];
  }>[];
}> {
  const context = contextOf(heard, hypotheses, isBassLikelyAt, {
    keyHeard,
    chordPath,
  });
  const { chords } = context;
  const boundaries = boundariesPlaced(chords, before, heard.eventIndex);
  const found = new Map<string, Judgement>();
  const gaps = copiesOverGaps(heard, hypotheses, hindsightStart(heard));
  const decorated = decoratedGaps(heard, hypotheses, gaps, chordPath);
  const resolutions = resolvedSixFours(heard, context, before);
  const suspended = resolvedSuspensions(heard, context);
  const opened = [
    ...suspended,
    ...respelledByThird(heard, context),
    ...respelledByResolution(heard, context),
    ...openedAtLatest(heard, context, boundaries.has(heard.eventIndex)),
    ...[...boundaries]
      .filter((boundary) => boundary < heard.eventIndex)
      .flatMap((boundary) => openedAtBoundary(heard, context, boundary)),
    ...seventhsAdded(heard, context),
    ...seventhsProven(heard, context, before),
    ...dominantsUnderLeadingTone(heard, context),
    ...impliedByLoneLine(heard, context),
    ...openedOverGaps(heard, context, hypotheses, gaps, decorated),
    ...resolutions,
  ];
  for (const judged of opened)
    if (!hypotheses.has(judged.hypothesis.id))
      found.set(judged.hypothesis.id, judged);
  for (const judged of extendedOverGaps(heard, hypotheses, gaps, decorated))
    found.set(judged.hypothesis.id, judged);
  const others = [
    ...chords,
    ...[...found.values()].map((each) => each.hypothesis),
  ];
  // A chord that opens over a longer span says all that the same chord opening later within it would, over the same bass.
  // One opening later at the beat's lowest note is the other placing of the chord, which the ranking weighs against it,
  // and so is one opening where notes held over its bass resolve, against the same chord heard from where that bass arrived.
  const datedBack = new Set(suspended.map((each) => each.hypothesis.id));
  const isOpenedEarlier = (hypothesis: ChordHypothesis) =>
    [...found.values()].some(
      ({ hypothesis: other }) =>
        !datedBack.has(other.id) &&
        other.start < hypothesis.start &&
        firstMemberInBass(other) === firstMemberInBass(hypothesis) &&
        chordId(other.chord) === chordId(hypothesis.chord),
    );
  const resolving = new Set(
    [...resolutions, ...suspended].map((each) => each.hypothesis.id),
  );
  const repeatedBy = (hypothesis: ChordHypothesis) =>
    resolving.has(hypothesis.id)
      ? []
      : others
          .filter((other) => repeatsPartOf(heard, hypothesis, other))
          .map((other) => other.id);
  const kept = [...found.values()].filter(
    ({ hypothesis }) =>
      resolving.has(hypothesis.id) ||
      (!isOpenedEarlier(hypothesis) &&
        !others.some((other) => isAbsorbedBy(heard, hypothesis, other))),
  );
  return {
    opened: kept.filter(
      ({ hypothesis }) => repeatedBy(hypothesis).length === 0,
    ),
    heldBack: kept.flatMap((judged) => {
      const repeatedIds = repeatedBy(judged.hypothesis);
      return repeatedIds.length === 0 ? [] : [{ judged, repeatedIds }];
    }),
  };
}

/**
 * The chords heard from a stronger beat before where they opened, each opened from that beat as a chord of its own and judged through every event since,
 * where it is still open there, no chord of the analysis already has its id, and the best path changes no chord at that beat.
 * Chord spans are preferred to begin on strong beats (Temperley, *Cognition*, p. 151), and a change of chord costs less the stronger the beat it falls on (p. 157),
 * so the chord heard from the earlier beat is a rival of the same chord heard from where it opened, and the ranking weighs the two starts by the cost of each change and of the notes between.
 * The rule places a change on the meter: where the chord before goes on through the beat, hearing the chord from there moves the change to it.
 * Where the path already changes chord at that beat, the change is on the beat already, and the two readings differ only in which chord the notes there belong to,
 * a choice the compatibility rule does not settle for notes two chords share (p. 150), so that reading stays offered behind the chord the path takes.
 * Which beat a chord may be heard from is the rule of the earlier beginning (see `behindEarlierBeat.ts`), which offers it behind the chord opened later until the ranking weighs it.
 * It opens from that beat only where its bass is already there, or no bass sounds there (see `earlierBeatBass.ts`); elsewhere it stays offered behind.
 */
export function openedFromEarlierBeats(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
  {
    keyHeard,
    chordPath,
    beginnings,
  }: Readonly<{
    keyHeard: string | undefined;
    chordPath: readonly Segment[];
    beginnings: readonly Readonly<{
      chord: Chord;
      start: number;
      opening: number;
    }>[];
  }>,
): readonly Judgement[] {
  if (beginnings.length === 0) return [];
  const context = contextOf(heard, hypotheses, isBassLikelyAt, {
    keyHeard,
    chordPath,
  });
  const chordAt = (event: number) => {
    const found = hypotheses.get(
      chordPath.find((segment) => segment.from <= event && event < segment.to)
        ?.id ?? "",
    );
    return found?.kind === "Chord" ? found : undefined;
  };
  return beginnings.flatMap(({ chord, start, opening }) => {
    if (
      hypotheses.has(`chord:${start}:${chordId(chord)}`) ||
      chordPath.some((segment) => segment.from === start) ||
      !isHeardFromBeatOverItsBass(heard, chord, {
        beat: start,
        start: opening,
        pedal: pedalFinder(heard, chord, context.likeliestKey, chordAt)(start),
      })
    )
      return [];
    const notes = membersAmong(chord, soundingAt(heard, start));
    const doubts = doubtsOf(chord, notes, {
      keys: context.keys,
      likeliestKey: context.likeliestKey,
      sounding: soundingAt(heard, heard.eventIndex),
    });
    return judgedOver(heard, { chord, notes, doubts }, start, context);
  });
}

/**
 * The harmonies a lone line implies that were offered behind another chord, each opened from its beat as a chord of its own and judged through every event since,
 * once the rule's own span has ended, and over that span at most, where no chord of the analysis already has its id from that beat.
 * The listener chooses the harmony a lone note implies among the chords that hold it by the harmonic variance rule and the strong beat rule (Temperley, *Cognition*, pp. 159–160),
 * which the ranking weighs, so the chord is a rival of the others there rather than only a second reading of them.
 * Two conditions keep to that source and to the opener's own reading of a lone line (see `impliedByLoneLine` and `isCarriedThrough`):
 * the chord the best path takes at the beat does not hold the note, since a lone note that the chord heard there holds is heard within that harmony rather than as a chord of its own (p. 159),
 * and the beat is no weaker than the beat the chord before it began on, since without the strong beat rule a lone note would be heard as a chord span of its own.
 * A third keeps to the reading of gaps (see `decoratedGaps.ts`): the notes over the span do not decorate a chord of the analysis's own heard where the span ends,
 * since a lone note that steps into a member of the following chord is a nonchord tone of that chord (Kostka, Payne & Almén, pp. 185–186; Burstein & Straus, pp. 128, 285).
 * Where any fails, the harmony stays offered behind (see `behindLoneLine.ts`), as naming the harmony of a lone line is a matter of interpretation (Kostka, Payne & Almén, p. 213).
 */
export function openedFromLoneLines(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
  {
    keyHeard,
    chordPath,
    implied,
  }: Readonly<{
    keyHeard: string | undefined;
    chordPath: readonly Segment[];
    implied: readonly Readonly<{ chord: Chord; start: number; end: number }>[];
  }>,
): readonly Judgement[] {
  if (implied.length === 0) return [];
  const context = contextOf(heard, hypotheses, isBassLikelyAt, {
    keyHeard,
    chordPath,
  });
  return implied
    .flatMap(({ chord, start, end }) => {
      const sounding = soundingAt(heard, start);
      const only = lonePitchClassOf(sounding);
      const atBeat = chordOnPathAt(context, start);
      const before = chordOnPathAt(context, start - 1);
      if (
        only === undefined ||
        hypotheses.has(`chord:${start}:${chordId(chord)}`) ||
        (atBeat !== undefined && pitchClassesOf(atBeat.chord).includes(only)) ||
        (before !== undefined && !isNoWeakerThan(heard, start, before.start)) ||
        isDecoratingChordAfter(heard, hypotheses, {
          gapStart: start,
          gapEnd: end,
        })
      )
        return [];
      const notes = membersAmong(chord, sounding);
      const doubts = doubtsOf(chord, notes, {
        keys: context.keys,
        likeliestKey: context.likeliestKey,
        sounding,
      });
      return judgedOver(
        heard,
        { chord, notes, doubts },
        start,
        context,
        true,
      ).map((judged) =>
        judged.hypothesis.end !== undefined && judged.hypothesis.end <= end
          ? judged
          : { ...judged, hypothesis: boundedAt(heard, judged.hypothesis, end) },
      );
    })
    .filter(({ hypothesis }) => !hypotheses.has(hypothesis.id));
}

/** What chords open among at the latest event, read from the hypotheses so far. */
function contextOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
  {
    keyHeard,
    chordPath,
  }: Readonly<{ keyHeard: string | undefined; chordPath: readonly Segment[] }>,
): Context {
  const likeliest = hypotheses.get(keyHeard ?? "");
  const chords = ofKinds(hypotheses, ["Chord"]).flatMap((each) =>
    each.kind === "Chord" && !isOfferedBehind(each) ? [each] : [],
  );
  const likeliestKey = likeliest?.kind === "Key" ? likeliest.key : undefined;
  const isRestrike = pedalRestrikeFinder(heard, ofKinds(hypotheses, ["Pedal"]));
  const keys = keysHeard(heard, hypotheses);
  const isFirstRestrike = firstRestrikeFinder(heard, chords, {
    likeliest: likeliestKey,
    kept: keys,
  });
  const isPedalBass = (note: ObservedNote, start: number) =>
    isRestrike(note) || isFirstRestrike(note, start);
  return {
    chords,
    basses: bassChoicesFinder(heard, hypotheses, isBassLikelyAt),
    keys,
    likeliestKey,
    chordPath,
    beatStart: firstEventOfBeat(heard),
    linkCostOf: linkCostFinder(heard, hypotheses, chords),
    isPedalBass,
    isPedalUnder: (chord, note, start) =>
      isPedalBass(note, start) && isSoundingAbove(heard, chord, note),
  };
}

/**
 * The chords sounding where a newly opened chord begins, read as ending there: each keeps its own hypothesis, in which the new chord's notes decorate it,
 * and gains a rival that stops there, so that the two chords can follow one another.
 * A chord that has ended since counts too, since a chord may open from where its beat began, before the latest event.
 */
export function boundedRivals(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  opened: readonly ChordHypothesis[],
): readonly ChordHypothesis[] {
  const chords = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" &&
    !isOfferedBehind(each) &&
    (each.status === "Open" || each.status === "Ended")
      ? [each]
      : [],
  );
  return opened.flatMap((chord) =>
    chords
      .filter(
        (each) =>
          each.start < chord.start &&
          (each.end ?? Number.POSITIVE_INFINITY) > chord.start &&
          chordId(each.chord) !== chordId(chord.chord),
      )
      .map((each) => boundedAt(heard, each, chord.start))
      .filter((each) => !hypotheses.has(each.id)),
  );
}

/**
 * The newly opened chords that are heard again while the same chord still sounds from earlier, each resting on the other chords that end where it begins.
 * Hearing the chord again claims that another chord came between, so it holds only while one of those does.
 */
export function withPredecessors(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  opened: readonly ChordHypothesis[],
): readonly ChordHypothesis[] {
  const chords = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" && !isOfferedBehind(each) ? [each] : [],
  );
  return opened.flatMap((chord) => {
    const isHeardAgain = chords.some(
      (each) =>
        each.end === undefined &&
        each.start < chord.start &&
        chordId(each.chord) === chordId(chord.chord),
    );
    const predecessorIds = chords
      .filter(
        (each) =>
          each.end === chord.start &&
          chordId(each.chord) !== chordId(chord.chord),
      )
      .map((each) => each.id);
    return isHeardAgain && predecessorIds.length > 0
      ? [{ ...chord, restsOn: [...chord.restsOn, ...predecessorIds] }]
      : [];
  });
}

/** The events where a chord's span ends, among the spans whose end this event placed or moved, and the latest event if a span ends there. */
function boundariesPlaced(
  chords: readonly ChordHypothesis[],
  before: ReadonlyMap<string, Hypothesis>,
  latest: number,
): ReadonlySet<number> {
  return new Set(
    chords.flatMap((each) =>
      each.status === "Ended" &&
      each.end !== undefined &&
      (each.end === latest || before.get(each.id)?.end !== each.end)
        ? [each.end]
        : [],
    ),
  );
}

/**
 * The dominant seventh chords heard where a major triad's seventh, spelled as its seventh, is struck without its root, each from where the triad began:
 * while the root is still heard as the bass, or, over another member of the triad in the bass, where the triad is V of the key heard likeliest,
 * its root was struck within it, and every note struck within it belongs to the seventh chord.
 * The seventh of V⁷, in root position or inversion, is often reached by a passing, neighbouring or other figure (Kostka, Payne & Almén, p. 236);
 * the book says this of the V⁷ of the key, so without the root in the bass the rule reads no further than that chord.
 * and the notes an accompaniment figure plays above its bass fill in the chord (p. 115), so without the root in the bass, only notes of the seventh chord count as filling it in.
 * An incomplete seventh chord keeps at least its root and its seventh (p. 237), so the root must have been heard.
 * Where the root is struck again with the seventh, the seventh chord opens there by the other rules.
 */
function seventhsAdded(heard: Heard, context: Context): readonly Judgement[] {
  return context.chords
    .filter((triad) => isTakingSeventh(heard, context, triad))
    .flatMap((triad) => withSeventhAdded(heard, context, triad));
}

/**
 * Whether the major triad lasts from before the latest event to it, and the latest event strikes its seventh without its root,
 * over its root in the bass, or over another of its members in the bass where it is V of the key heard likeliest, its root was struck within it,
 * and every note struck within it belongs to the seventh chord.
 */
function isTakingSeventh(
  heard: Heard,
  context: Context,
  triad: ChordHypothesis,
): boolean {
  const latest = heard.eventIndex;
  const [root = -1] = pitchClassesOf(triad.chord);
  const struck = struckAt(heard, latest);
  const seventh = nameOf(
    spelledMembers({ root: triad.chord.root, quality: "DominantSeventh" })[3] ??
      triad.chord.root,
  );
  const bassesAt = context
    .basses(latest)
    .flatMap(({ note }) => (note === undefined ? [] : [note.pitchClass]));
  return (
    triad.chord.quality === "Major" &&
    triad.start < latest &&
    (triad.status === "Open" ||
      (triad.status === "Ended" && triad.end === latest)) &&
    struck.some((note) => nameOf(note.spelling) === seventh) &&
    !struck.some((note) => note.pitchClass === root) &&
    (bassesAt.includes(root) ||
      (isDominantOf(context.likeliestKey, triad.chord) &&
        isFilledInWithRoot(heard, triad) &&
        bassesAt.some((bass) => pitchClassesOf(triad.chord).includes(bass))))
  );
}

/** Whether the chord stands on the dominant of the key, the fifth degree above its tonic. */
function isDominantOf(key: Key | undefined, chord: Chord): boolean {
  return (
    key !== undefined &&
    nameOf(dominantSeventhOf(key).root) === nameOf(chord.root)
  );
}

/** Whether the notes struck from where the triad began up to the latest event include its root, and all are spelled as members of its dominant seventh chord. */
function isFilledInWithRoot(heard: Heard, triad: ChordHypothesis): boolean {
  const [root = -1] = pitchClassesOf(triad.chord);
  const members = spelledMembers({
    root: triad.chord.root,
    quality: "DominantSeventh",
  }).map(nameOf);
  const struck = heard.notes.filter(
    (note) =>
      note.eventIndex >= triad.start && note.eventIndex < heard.eventIndex,
  );
  return (
    struck.some((note) => note.pitchClass === root) &&
    struck.every((note) => members.includes(nameOf(note.spelling)))
  );
}

function withSeventhAdded(
  heard: Heard,
  context: Context,
  triad: ChordHypothesis,
): readonly Judgement[] {
  const chord: Chord = { root: triad.chord.root, quality: "DominantSeventh" };
  const notes = membersAmong(
    chord,
    heard.notes.filter((note) => note.eventIndex >= triad.start),
  );
  const candidate = { chord, notes, doubts: [] };
  return heldFrom(heard, candidate, triad.start, context);
}

/**
 * The dominant seventh chords heard where a major triad took its seventh, spelled as its seventh, for a decoration that then did not go on as one,
 * and the next note in its line, struck at the latest event, falls from it by step: each from where the seventh was struck, where the triad's span now ends,
 * where its root was heard with it, and its root was the bass there or, over another member of the triad in the bass, the triad is V of the key heard likeliest
 * and every note struck from there belongs to the seventh chord.
 * The seventh of V⁷ may be approached as an appoggiatura or by another figure, and it resolves down by step (Kostka, Payne & Almén, pp. 235–36),
 * so a note that fails as a decoration of the triad but resolves as its seventh is a member of the seventh chord, which sounds from that note on.
 * An incomplete seventh chord keeps at least its root and its seventh (p. 237), so the root must have been heard.
 */
function seventhsProven(
  heard: Heard,
  context: Context,
  before: ReadonlyMap<string, Hypothesis>,
): readonly Judgement[] {
  return context.chords.flatMap((triad) => {
    const earlier = before.get(triad.id);
    const seventh =
      earlier?.kind === "Chord"
        ? provenSeventhOf(heard, triad, earlier)
        : undefined;
    if (earlier?.kind !== "Chord" || seventh === undefined) return [];
    const start = seventh.eventIndex;
    const chord: Chord = { root: triad.chord.root, quality: "DominantSeventh" };
    const heardWith = [
      ...earlier.memberIds.flatMap((id) => noteOf(heard, id) ?? []),
      ...heard.notes.filter((note) => note.eventIndex >= start),
    ];
    if (!isSeventhBorne(heard, context, { triad, start, heardWith })) return [];
    const notes = membersAmong(chord, heardWith);
    return judgedOver(heard, { chord, notes, doubts: [] }, start, context);
  });
}

/**
 * The note spelled as the major triad's seventh that the triad, as it stood before the latest event, tolerated and now ends before,
 * where the next note in that note's line is struck at the latest event a step below it.
 */
function provenSeventhOf(
  heard: Heard,
  triad: ChordHypothesis,
  earlier: ChordHypothesis,
): ObservedNote | undefined {
  if (triad.chord.quality !== "Major" || !isLive(earlier)) return undefined;
  const seventh = nameOf(
    spelledMembers({ root: triad.chord.root, quality: "DominantSeventh" })[3] ??
      triad.chord.root,
  );
  const isProven = (note: ObservedNote | undefined) => {
    const after = note === undefined ? undefined : nextInLine(heard, note);
    return (
      note !== undefined &&
      after?.eventIndex === heard.eventIndex &&
      (triad.end ?? Number.POSITIVE_INFINITY) <= note.eventIndex &&
      nameOf(note.spelling) === seventh &&
      after.midi < note.midi &&
      motionBetween(note.midi, after.midi) === "Step"
    );
  };
  return earlier.pending
    .map(({ noteId }) => noteOf(heard, noteId))
    .find(isProven);
}

/**
 * Whether the triad's root was heard among the notes given, and its root was the bass where the seventh chord begins
 * or, over another of its members in the bass, it is V of the key heard likeliest and every note struck from there before the latest event belongs to its dominant seventh chord.
 */
function isSeventhBorne(
  heard: Heard,
  context: Context,
  {
    triad,
    start,
    heardWith,
  }: Readonly<{
    triad: ChordHypothesis;
    start: number;
    heardWith: readonly ObservedNote[];
  }>,
): boolean {
  const triadMembers = pitchClassesOf(triad.chord);
  const [root = -1] = triadMembers;
  const members = spelledMembers({
    root: triad.chord.root,
    quality: "DominantSeventh",
  }).map(nameOf);
  const basses = context
    .basses(start)
    .flatMap(({ note }) => (note === undefined ? [] : [note.pitchClass]));
  const struckWithin = heard.notes.filter(
    (note) => note.eventIndex >= start && note.eventIndex < heard.eventIndex,
  );
  return (
    heardWith.some((note) => note.pitchClass === root) &&
    (basses.includes(root) ||
      (isDominantOf(context.likeliestKey, triad.chord) &&
        basses.some((bass) => triadMembers.includes(bass)) &&
        struckWithin.every((note) => members.includes(nameOf(note.spelling)))))
  );
}

/**
 * The dominant seventh chords heard where the root of one is struck within the span of a diminished triad of its upper members, each from where the triad began.
 * V⁴₃ and vii°⁶ share their bass and the members 2̂, 4̂ and 7̂, and both are dominant chords leading to the tonic (Burstein & Straus, p. 198);
 * V and vii° share the dominant function, so that moving from one to the other is no progression (Kostka, Payne & Almén, p. 102),
 * and V⁴₃ does the work of vii°⁶ where the texture has room for a fourth note (p. 231).
 * So once the dominant's root sounds with the triad's notes, they are heard as that seventh chord as well as the triad, and the ranking weighs the two.
 * Where the notes come only as a line of single notes, the harmony is one the melody implies, not a texture with room for a V⁴₃ (p. 231; Temperley, 2001, pp. 159–160),
 * so two of the seventh chord's members must sound together within the triad's span.
 */
function dominantsUnderLeadingTone(
  heard: Heard,
  context: Context,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const struck = struckAt(heard, latest);
  return context.chords.flatMap((triad) => {
    if (
      triad.chord.quality !== "Diminished" ||
      !isLive(triad) ||
      triad.start >= latest ||
      (triad.end ?? Number.POSITIVE_INFINITY) <= latest
    )
      return [];
    const chord: Chord = {
      root: transposed(triad.chord.root, -2, -4),
      quality: "DominantSeventh",
    };
    if (
      !struck.some((note) => nameOf(note.spelling) === nameOf(chord.root)) ||
      !hasMembersTogether(heard, chord, triad.start)
    )
      return [];
    const notes = membersAmong(chord, [
      ...triad.memberIds.flatMap((id) => noteOf(heard, id) ?? []),
      ...heard.notes.filter((note) => note.eventIndex >= triad.start),
    ]);
    return openedFrom(heard, { chord, notes }, triad.start, context, undefined);
  });
}

/** Whether two of the chord's members have sounded together at some event from the one given to the latest. */
function hasMembersTogether(heard: Heard, chord: Chord, from: number): boolean {
  const members = pitchClassesOf(chord);
  for (let event = from; event <= heard.eventIndex; event++) {
    const sounding = soundingAt(heard, event).flatMap((note) =>
      members.includes(note.pitchClass) ? [note.pitchClass] : [],
    );
    if (new Set(sounding).size >= 2) return true;
  }
  return false;
}

/** The chords a six-four's sixth and fourth may resolve into over its bass. */
const RESOLUTIONS = ["Major", "Minor", "DominantSeventh"] as const;

/**
 * The chords on the bass of each six-four whose sixth and fourth resolved at an event this event settled:
 * where this event ended its span there, or moved it back there, and where the six-four goes on because the notes struck now pass on down by step from the resolving notes.
 * Each is heard from the resolution, from the notes sounding there, each note struck there among its members, whether or not it has ended since.
 */
function resolvedSixFours(
  heard: Heard,
  context: Context,
  before: ReadonlyMap<string, Hypothesis>,
): readonly Judgement[] {
  const ended = context.chords.flatMap((each) =>
    each.end !== undefined &&
    (each.end === heard.eventIndex || before.get(each.id)?.end !== each.end) &&
    endsWhereSixFourResolves(each)
      ? [{ sixFour: each, at: each.end }]
      : [],
  );
  const passedOn = context.chords.flatMap((each) => {
    const at = resolutionPassedOn(each, before.get(each.id));
    return at === undefined ? [] : [{ sixFour: each, at }];
  });
  return [...ended, ...passedOn].flatMap(({ sixFour, at }) => {
    const bass = spelledMembers(sixFour.chord)[2];
    if (bass === undefined) return [];
    const sounding = soundingAt(heard, at);
    const struck = struckAt(heard, at);
    return RESOLUTIONS.flatMap((quality) => {
      const chord: Chord = { root: bass, quality };
      const notes = membersAmong(chord, sounding);
      return isEnough(chord, notes, context.likeliestKey) &&
        struck.every((note) => notes.includes(note))
        ? judgedOver(heard, { chord, notes, doubts: [] }, at, context, true)
        : [];
    });
  });
}

/**
 * The event at which a six-four's sixth and fourth resolved, where this event let the resolving notes pass on and kept the six-four going past them.
 * They still fall to the fifth and third above the bass there, so the chord on that bass sounds from there as well (Kostka, Payne & Almén, p. 139).
 */
function resolutionPassedOn(
  sixFour: ChordHypothesis,
  before: Hypothesis | undefined,
): number | undefined {
  if (before?.kind !== "Chord") return undefined;
  const answered = before.pending.filter(
    (each) =>
      each.isSixFourResolution &&
      !sixFour.pending.some((other) => other.noteId === each.noteId),
  );
  const at = answered[0]?.eventIndex;
  return at !== undefined && (sixFour.end === undefined || sixFour.end > at)
    ? at
    : undefined;
}

/**
 * The chords on a new bass that the notes sounding over it from the chord before resolve into by step, as the next notes are struck within the measure on a beat no stronger,
 * each heard from where that bass arrived, with the notes over it as its suspensions, retardations and appoggiaturas.
 * Bass notes struck alone on members of the chord before the resolution are part of the figure (see `isBassAloneUnder`).
 * A suspension holds a tone of the chord before after the other parts, the bass among them, have moved on to the next chord, whether or not it is tied to its preparation,
 * and resolves down by step (Kostka, Payne & Almén, p. 195); a retardation resolves up by step (p. 198; Burstein & Straus, p. 133);
 * and an accented appoggiatura is reached by leap and left by step (Kostka, Payne & Almén, pp. 205–206).
 * A dissonance needs only to be closely followed by a note a step away, however it is approached (Temperley, *Cognition*, p. 153).
 * At a cadence in the Classical style, retardations combine with suspensions over the tonic's bass, and the chord begins as soon as its bass arrives,
 * rather than being heard as another chord over that bass (Kostka, Payne & Almén, p. 198).
 * Other tones may come between a suspension and its resolution (p. 197), so the resolution may come later than a beat; within the measure is a choice of the analysis.
 * A bass already sounding before is a pedal point, which starts as a member of the chords above it (p. 210), and a sixth and fourth together above the bass are a six-four (p. 135);
 * neither opens a chord here, and nor does a bass that no dominant of it comes before.
 */
function resolvedSuspensions(
  heard: Heard,
  context: Context,
): readonly Judgement[] {
  return arrivalsBefore(heard, heard.eventIndex).flatMap((arrival) =>
    suspensionsResolvedFrom(heard, context, arrival),
  );
}

/**
 * The events a bass may have arrived at before the latest event, within its measure: the last event at which notes are struck,
 * and, past events that strike a single note, the one before each.
 */
function arrivalsBefore(heard: Heard, latest: number): readonly number[] {
  const found: number[] = [];
  for (
    let event = lastStruckBefore(heard, latest);
    event !== undefined && isInMeasureOf(heard, event, latest);
    event = lastStruckBefore(heard, event)
  ) {
    found.push(event);
    if (struckAt(heard, event).length !== 1) break;
  }
  return found;
}

/** The chords on a new bass arriving at the given event that the notes sounding over it resolve into at the latest event. */
function suspensionsResolvedFrom(
  heard: Heard,
  context: Context,
  arrival: number,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const struck = struckAt(heard, latest);
  const bass = bassAt(heard, arrival);
  const between = Array.from(
    { length: latest - arrival - 1 },
    (_, index) => arrival + 1 + index,
  );
  if (
    bass === undefined ||
    struck.length === 0 ||
    !isNewBassAt(heard, bass, arrival) ||
    bassAt(heard, latest)?.pitchClass !== bass.pitchClass ||
    !isNoWeakerThan(heard, arrival, latest) ||
    !isAfterDominantOf(context, arrival, bass)
  )
    return [];
  const above = soundingAt(heard, arrival).filter(
    (note) => note.midi > bass.midi,
  );
  return RESOLUTIONS.flatMap((quality) => {
    const chord: Chord = { root: bass.spelling, quality };
    const members = pitchClassesOf(chord);
    const notes = membersAmong(chord, [
      ...new Set([...soundingAt(heard, arrival), ...soundingAt(heard, latest)]),
    ]);
    const held = above.filter((note) => !members.includes(note.pitchClass));
    const isFigure =
      held.length > 0 &&
      !isSixFour(bass, held) &&
      between.every((event) => isBassAloneUnder(heard, event, chord, held)) &&
      struck.every((note) => notes.includes(note)) &&
      held.every((note) => isResolvedInto(heard, chord, note));
    return isFigure && isEnough(chord, notes, context.likeliestKey)
      ? suspendedOver(
          heard,
          { chord, notes, doubts: [] },
          arrival,
          held,
          context,
        )
      : [];
  });
}

/**
 * Whether the notes struck at the latest event resolve the note into the chord by step, read in its voice:
 * where its line goes on, the note that carries on its voice (see `delayingResolutionOf`) is that resolution,
 * and where it has no next note, as an inner voice of a block chord often has none, a member a step from it is struck.
 */
function isResolvedInto(
  heard: Heard,
  chord: Chord,
  note: ObservedNote,
): boolean {
  const latest = heard.eventIndex;
  const struck = struckAt(heard, latest);
  if (suspensionResolutionOf(chord, note.midi, struck) === undefined)
    return false;
  if (nextInLine(heard, note) === undefined) return true;
  const resolution = delayingResolutionOf(heard, note, latest);
  return (
    resolution?.eventIndex === latest &&
    pitchClassesOf(chord).includes(resolution.pitchClass)
  );
}

/** The last event before the given one at which a note is struck. */
function lastStruckBefore(heard: Heard, event: number): number | undefined {
  for (let index = event - 1; index >= 0; index--)
    if (struckAt(heard, index).length > 0) return index;
  return undefined;
}

/** Whether the two events fall in the same measure. */
export function isInMeasureOf(
  heard: Heard,
  first: number,
  second: number,
): boolean {
  const from = heard.events[first];
  const to = heard.events[second];
  return (
    from !== undefined &&
    to !== undefined &&
    Math.abs(from.measureStart - to.measureStart) < TOLERANCE
  );
}

/** Whether the bass is struck at the event on a pitch class that the bass just before did not have, so that it arrives there rather than going on as a pedal. */
function isNewBassAt(heard: Heard, bass: ObservedNote, event: number): boolean {
  const before = event > 0 ? bassAt(heard, event - 1) : undefined;
  return (
    bass.eventIndex === event &&
    (before === undefined || before.pitchClass !== bass.pitchClass)
  );
}

/** The qualities a dominant of a root a fifth below has: V and V⁷. */
const DOMINANTS = ["Major", "DominantSeventh", "DominantNinth"];

/** The qualities a leading-tone chord of a root a half step above has: vii°, viiø⁷ and vii°⁷. */
const LEADING_TONE_CHORDS = [
  "Diminished",
  "HalfDiminishedSeventh",
  "DiminishedSeventh",
];

/**
 * Whether the chord heard just before the event, the one on the path of chords preferred there, is a dominant of the bass:
 * V or V⁷ on the fifth above it, or vii° on the half step below it,
 * since the tonic arrives under the dominant's notes held over it at a cadence (Kostka, Payne & Almén, p. 198), and vii° shares the dominant's function (p. 102).
 */
function isAfterDominantOf(
  context: Context,
  event: number,
  bass: ObservedNote,
): boolean {
  const before = chordOnPathAt(context, event - 1);
  if (before === undefined) return false;
  const above = (pitchClassesOf(before.chord)[0] ?? 0) - bass.pitchClass;
  const interval = (above + 12) % 12;
  return (
    (interval === 7 && DOMINANTS.includes(before.chord.quality)) ||
    (interval === 11 && LEADING_TONE_CHORDS.includes(before.chord.quality))
  );
}

/**
 * Whether the first event falls on a beat no weaker than the second, as a suspension resolves.
 * A suspension is defined by its preparation, the held note, and its resolution a step below (Kostka, Payne & Almén, p. 195);
 * the same page says it almost always falls on an accented beat, which is how it usually sits rather than part of what it is.
 * A note held over that resolves on a stronger beat is accented at its resolution instead, as an accented neighbour is by its stronger position (p. 195).
 */
export function isNoWeakerThan(
  heard: Heard,
  first: number,
  second: number,
): boolean {
  return (
    (heard.events[first]?.metricWeight ?? 0) >=
    (heard.events[second]?.metricWeight ?? 0)
  );
}

/** Whether the notes above the bass hold both its sixth and its fourth, as a six-four does. */
function isSixFour(
  bass: ObservedNote,
  notes: readonly ObservedNote[],
): boolean {
  const intervals = notes.map(
    (note) => (note.pitchClass - bass.pitchClass + 12) % 12,
  );
  return (
    intervals.includes(5) && (intervals.includes(8) || intervals.includes(9))
  );
}

/**
 * The chord judged from where its bass arrived to the latest event, with the given notes held over that bass waiting to be answered by the next notes struck,
 * where it is still open. A note struck with the bass that its line reaches in no way an embellishing tone is reached, or that has no line before it,
 * waits all the same, since how it is approached does not matter to its resolution (Temperley, *Cognition*, p. 153).
 */
function suspendedOver(
  heard: Heard,
  { chord, notes, doubts }: Candidate,
  arrival: number,
  held: readonly ObservedNote[],
  { basses, isPedalBass, isPedalUnder }: Context,
): readonly Judgement[] {
  if (
    !basses(arrival).some(({ note }) =>
      hasMemberInBass(chord, note, arrival, (bass) =>
        isPedalUnder(chord, bass, arrival),
      ),
    )
  )
    return [];
  const bassNotes = basses(arrival).map(({ note }) => note);
  const members = pitchClassesOf(chord);
  const unapproached = held.filter(
    (note) =>
      note.eventIndex === arrival &&
      approachOver(heard, note, members, [], true) === undefined,
  );
  const atArrival = judgeEvent(
    heard,
    {
      ...initial(heard, { chord, notes }, arrival, bassNotes),
      doubts,
      pending: unapproached.map((note) => waitingOver(heard, note)),
    },
    arrival,
    (note) => isPedalBass(note, arrival),
  );
  const heldIds = new Set(held.map((note) => note.id));
  const pending = atArrival.hypothesis.pending.map((each) =>
    heldIds.has(each.noteId) ? { ...each, isSuspendedOverBass: true } : each,
  );
  const judged = judgedFrom(
    heard,
    { ...atArrival.hypothesis, pending },
    arrival + 1,
    (note) => isPedalBass(note, arrival),
  );
  return judged.hypothesis.status === "Open"
    ? [
        {
          hypothesis: opened(judged.hypothesis),
          tolerated: judged.tolerated,
          resolved: judged.resolved,
        },
      ]
    : [];
}

/** A note struck as a chord arrives, waiting over its bass for its resolution, approached as its line approaches it, or by leap where its line has no note before it. */
function waitingOver(heard: Heard, note: ObservedNote): Pending {
  const before = previousInLine(heard, note);
  const beforeMidi = before?.midi ?? note.midi;
  return {
    noteId: note.id,
    midi: note.midi,
    eventIndex: note.eventIndex,
    approach:
      before === undefined ? "Leap" : motionBetween(beforeMidi, note.midi),
    direction: Math.sign(note.midi - beforeMidi),
    beforeMidi,
    isFromMember: false,
    isAtChordStart: true,
    isSixFourResolution: false,
    isSuspendedOverBass: true,
  };
}

/**
 * The triads that take the place of a triad heard without its third, once the third heard is the other one:
 * a triad opened from its root and fifth took its quality from the key, so when a note a third above its root shows the other quality
 * and ends it, the triad of that quality is heard from where it began.
 */
function respelledByThird(
  heard: Heard,
  context: Context,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const struck = struckAt(heard, latest);
  return context.chords
    .filter((each) => each.status === "Ended" && each.end === latest)
    .flatMap((ended) => {
      const notes = ended.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
      if (!lacksThird(ended.chord, notes)) return [];
      return struck.flatMap((third) =>
        chordsContaining(third.spelling)
          .filter(
            (chord) =>
              isTriad(chord) &&
              chord.quality !== ended.chord.quality &&
              nameOf(chord.root) === nameOf(ended.chord.root) &&
              pitchClassesOf(chord)[1] === third.pitchClass,
          )
          .flatMap((chord) =>
            heldFrom(
              heard,
              { chord, notes: [...notes, third], doubts: [] },
              ended.start,
              context,
            ),
          ),
      );
    });
}

/**
 * The German augmented sixth chords that take the place of a dominant seventh chord over its root, sounding until the latest event or ending there, once its bass falls a half step to the bass struck at the latest event.
 * The German augmented sixth chord sounds like a dominant seventh chord, and the listener tells the two apart only by the resolution (Kostka, Payne & Almén, p. 388):
 * the augmented sixth chord's bass falls a half step to the fifth degree while the note an augmented sixth above it rises to the same degree (p. 382), so the chord has led to V,
 * where a dominant seventh chord would have moved down a fifth. So the augmented sixth chord is heard from where the seventh chord began, over the same notes, whichever way they were spelled.
 */
function respelledByResolution(
  heard: Heard,
  context: Context,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const bass = bassAt(heard, latest);
  if (bass === undefined || bass.eventIndex !== latest) return [];
  return context.chords
    .filter(
      (each) =>
        (each.status === "Open" ||
          (each.status === "Ended" && each.end === latest)) &&
        each.chord.quality === "DominantSeventh" &&
        isResolvedAsAugmentedSixth(heard, each, bass),
    )
    .flatMap((seventhChord) =>
      judgedOver(
        heard,
        {
          chord: { root: seventhChord.chord.root, quality: "GermanSixth" },
          notes: seventhChord.memberIds.flatMap(
            (id) => noteOf(heard, id) ?? [],
          ),
          doubts: [],
        },
        seventhChord.start,
        context,
        true,
      ),
    );
}

/**
 * Whether the bass just before the event of the bass given was the seventh chord's root, the bass given falls from it to the pitch class a half step below,
 * as the lowered sixth degree falls to the fifth, and the notes struck with it belong to V over that bass or to the six-four over it.
 */
function isResolvedAsAugmentedSixth(
  heard: Heard,
  seventhChord: ChordHypothesis,
  bass: ObservedNote,
): boolean {
  const root = pitchClassOf(seventhChord.chord.root);
  const bassBefore = bassAt(heard, bass.eventIndex - 1);
  return (
    bassBefore?.pitchClass === root &&
    bass.pitchClass === modulo(root - 1, 12) &&
    bass.midi < bassBefore.midi &&
    isDominantOrSixFourOver(struckAt(heard, bass.eventIndex), bass)
  );
}

/** Intervals above the fifth degree, in semitones, of the dominant seventh chord on it and of the tonic six-four over it, major or minor. */
const DOMINANT_OVER_FIFTH = [0, 4, 7, 10];
const SIX_FOUR_OVER_FIFTH = [0, 5, 8, 9];

/**
 * Whether the notes struck, two pitch classes at least, all belong to V over the bass, or to the tonic six-four over it.
 * An augmented sixth chord moves to V, or to the tonic six-four and then V (Kostka, Payne & Almén, p. 383; Burstein & Straus, pp. 414–415).
 */
function isDominantOrSixFourOver(
  struck: readonly ObservedNote[],
  bass: ObservedNote,
): boolean {
  const intervals = new Set(
    struck.map((note) => modulo(note.pitchClass - bass.pitchClass, 12)),
  );
  return (
    intervals.size >= 2 &&
    [DOMINANT_OVER_FIFTH, SIX_FOUR_OVER_FIFTH].some((chord) =>
      [...intervals].every((interval) => chord.includes(interval)),
    )
  );
}

/**
 * The chords that open at the latest event, from the closest group of notes at hand to the widest, looking no further than the first group that opens a chord.
 * The first group is the notes of the beat, which a chord is heard from as a whole. It begins where the beat begins,
 * or where the beat's lowest note is struck if that comes later, since the bass of a broken figure is chosen by its metric placement and register
 * (Kostka, Payne & Almén, p. 134). Where that lowest note is the chord's root, the chord begins where the beat does:
 * the root arriving below makes the notes heard before it in the beat one harmony with it, as when a bass descent to an F♯ makes the chords before it one F♯ minor harmony (after Temperley, 2001, p. 213). Next come the notes just before the struck notes in their lines, or in the bass part for a bass struck after a rest (see `previousForOpening`), and then, while no chord is open,
 * every note since the last chord ended, from the first of them that the chord holds.
 * A note that a step soon follows in its line does not count toward any group, though the chord it sounds in may still take it as a member.
 * A chord that cannot begin where its group does begins at the latest event.
 * A beat of one pitch class opens nothing while the chord sounding has it as a member, and carries on the chord heard last where none sounds.
 */
function openedAtLatest(
  heard: Heard,
  context: Context,
  isAtBoundary: boolean,
): readonly Judgement[] {
  const beat = notesOfBeat(heard);
  if (isCarriedThrough(beat.notes, context.chords)) return [];
  return uniqueById([
    ...carriedOn(heard, beat, context),
    ...openedFromGroups(heard, context, isAtBoundary, beat),
  ]);
}

/**
 * Where the beat before the latest event sounded one pitch class alone throughout, struck as it began, in one voice or in octaves,
 * and the chord the best path took just before that beat does not hold it and began on a beat no stronger, the primary triads of the key likeliest so far that hold it, each heard from that beat.
 * An unaccompanied melody implies harmonies its notes alone do not name: a note may imply any of the chords that hold it,
 * and the listener chooses among them by the harmonic variance rule, which prefers roots close on the line of fifths to the harmonies heard before,
 * and by the strong beat rule, which keeps the harmonic rhythm slow (Temperley, 2001, pp. 159–160).
 * So these chords open as rivals of the chord going on and of each other, and the ranking, which weighs both rules, chooses among them.
 * Without the strong beat rule, a lone note would be heard as a chord span of its own (p. 159), so a lone beat implies a change of harmony only where it is no weaker than the beat the harmony before it began on.
 * How well a note fits a chord is weighed by how long it lasts (p. 160), so a beat is heard as one pitch class only once it has passed,
 * and the first note of a broken chord is not taken for a line.
 * The tonic, subdominant and dominant triads represent the three functions most tonal progressions are built from,
 * and a harmonization chooses chords that hold the melody's notes (Burstein & Straus, pp. 114–118).
 * Their roots are also the three nearest the tonic on the line of fifths, as the variance rule prefers within a key. Opening only these three is a choice of the analysis.
 */
function impliedByLoneLine(
  heard: Heard,
  context: Context,
): readonly Judgement[] {
  const start = loneBeatPassed(heard);
  const { likeliestKey } = context;
  if (start === undefined || likeliestKey === undefined) return [];
  const sounding = soundingAt(heard, start);
  const [only = -1] = sounding.map((note) => note.pitchClass);
  const before = chordOnPathAt(context, start - 1);
  if (
    before !== undefined &&
    (pitchClassesOf(before.chord).includes(only) ||
      !isNoWeakerThan(heard, start, before.start))
  )
    return [];
  const found = primaryTriadsOf(likeliestKey)
    .filter((chord) => pitchClassesOf(chord).includes(only))
    .flatMap((chord) => {
      const notes = membersAmong(chord, sounding);
      if (notes.length === 0) return [];
      const doubts = doubtsOf(chord, notes, {
        keys: context.keys,
        likeliestKey,
        sounding,
      });
      return judgedOver(heard, { chord, notes, doubts }, start, context, true);
    });
  return found.length === 0
    ? []
    : withinChangeOfCheapest(heard, found, sounding, context);
}

/**
 * The chords offered behind others over a stretch where no chord of its own is heard, each opened as a chord of its own over that stretch,
 * where the chord the analysis hears straight after the stretch is another chord.
 * The analysis gives every stretch of the music a chord (Temperley, *Cognition*, p. 147), and the rule that offers the copy already hears its chord over those notes,
 * so the ranking weighs it there against the stretch left without a chord.
 * The chord holds the stretch alone, so that it does not stand against the chords heard on either side, which other readings rest on.
 * It opens once the copy's span has ended, so that it holds the notes the copy's rule heard, with the doubts they raise, as any chord does.
 * Only copies within the hindsight are opened, since the ranking no longer weighs what came before.
 * No copy opens over notes that decorate the chord heard after them (see `decoratedGaps.ts`), since they are not a chord of their own.
 */
function openedOverGaps(
  heard: Heard,
  context: Context,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  gaps: readonly CopyOverGap[],
  decorated: readonly DecoratedGap[],
): readonly Judgement[] {
  return gaps.flatMap((gap) => {
    const { copy, gapStart, gapEnd } = gap;
    if (chordsAfterGap(hypotheses, gap).length > 0) return [];
    if (isDecorated(decorated, gap)) return [];
    const notes = notesOverGap(heard, gap);
    const doubts = doubtsOf(copy.chord, notes, {
      keys: context.keys,
      likeliestKey: context.likeliestKey,
      sounding: soundingAt(heard, gapStart),
    });
    const { behind: _, ...chord } = copy;
    const hypothesis: ChordHypothesis = {
      ...chord,
      id: gapReadingIdOf(copy.chord, gapStart),
      start: gapStart,
      end: gapEnd,
      status: "Ended",
      basses: bassesFrom(copy, gapStart).filter((each) => each.from < gapEnd),
      memberIds: notes.map((note) => note.id),
      restsOn: [],
      reasons: [gapReason(notes)],
      pending: [],
      doubts,
    };
    return [{ hypothesis, tolerated: [], resolved: [] }];
  });
}

/**
 * The chords heard straight after a stretch where no chord of its own is heard, each heard from the start of the stretch instead,
 * where a chord offered behind others over the stretch is the same chord.
 * The rule that offers the copy hears the chord begin earlier than the analysis did, as the strong beat rule allows (Temperley, *Cognition*, p. 150),
 * so the chord is heard from there, and keeps what is built on it.
 * So is a chord whose notes the gap decorates, where `decoratedGaps.ts` hears it from the gap's start.
 */
function extendedOverGaps(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  gaps: readonly CopyOverGap[],
  decorated: readonly DecoratedGap[],
): readonly Judgement[] {
  const asCopied = gaps.flatMap((gap) =>
    chordsAfterGap(hypotheses, gap).map((after) =>
      extendedOverCopy(heard, after, gap),
    ),
  );
  const asDecorated = decorated.flatMap((gap) => {
    if (!gap.isHeardFromGap) return [];
    return [
      gap.copy === undefined
        ? extendedOverDecorations(heard, gap)
        : extendedOverCopy(heard, gap.after, { ...gap, copy: gap.copy }),
    ];
  });
  return [...asCopied, ...asDecorated];
}

/** The chord heard from the gap's start, with the copy's bass and members there. */
function extendedOverCopy(
  heard: Heard,
  after: ChordHypothesis,
  gap: CopyOverGap,
): Judgement {
  const notes = notesOverGap(heard, gap);
  return extendedFrom(
    after,
    gap.gapStart,
    bassesFrom(gap.copy, gap.gapStart).filter((each) => each.from < gap.gapEnd),
    { notes, reason: gapReason(notes) },
  );
}

/** The chord heard from the gap's start, with the bass there and the members of the chord sounding in the gap. */
function extendedOverDecorations(heard: Heard, gap: DecoratedGap): Judgement {
  const { after, gapStart, gapEnd } = gap;
  const notes = soundingBetween(heard, gapStart, gapEnd).filter(
    (note) => memberIndexOf(after.chord, note.pitchClass) !== undefined,
  );
  const basses = openingBassUnder(heard, after.chord, gapStart, [
    bassAt(heard, gapStart),
  ]);
  return extendedFrom(after, gapStart, basses, {
    notes,
    reason: { ...gapReason(notes), condition: GAP_DECORATES },
  });
}

function extendedFrom(
  after: ChordHypothesis,
  start: number,
  basses: ChordHypothesis["basses"],
  {
    notes,
    reason,
  }: Readonly<{ notes: readonly ObservedNote[]; reason: Reason }>,
): Judgement {
  return {
    hypothesis: {
      ...after,
      start,
      openedAt: after.openedAt ?? after.start,
      basses: [...basses, ...after.basses],
      memberIds: [
        ...notes.map((note) => note.id),
        ...after.memberIds.filter(
          (id) => !notes.some((note) => note.id === id),
        ),
      ],
      reasons: [...after.reasons, reason],
    },
    tolerated: [],
    resolved: [],
  };
}

/** The live chords of the analysis's own that begin where the gap ends, with the copy's chord. */
function chordsAfterGap(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  { copy, gapEnd }: CopyOverGap,
): readonly ChordHypothesis[] {
  return [...hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" &&
    !isOfferedBehind(each) &&
    isLive(each) &&
    each.start === gapEnd &&
    chordId(each.chord) === chordId(copy.chord)
      ? [each]
      : [],
  );
}

/** The copy's members that sound within the gap. */
function notesOverGap(
  heard: Heard,
  { copy, gapStart, gapEnd }: CopyOverGap,
): readonly ObservedNote[] {
  const onset = heard.events[gapStart]?.onset ?? 0;
  return copy.memberIds.flatMap((id) => {
    const note = noteOf(heard, id);
    return note !== undefined &&
      note.end > onset + TOLERANCE &&
      note.eventIndex < gapEnd
      ? [note]
      : [];
  });
}

function gapReason(notes: readonly ObservedNote[]): Reason {
  return {
    condition: GAP_HEARD,
    isMet: true,
    isFinding: true,
    noteIds: notes.map((note) => note.id),
  };
}

/** Why a chord offered behind others opens as a chord of its own. */
const GAP_HEARD =
  "No other chord is heard over some of these notes, and another reading already hears this chord over them.";

/** Why a chord is heard from where the notes that lead into it begin. */
const GAP_DECORATES =
  "The notes just before this chord lead into it, so it is heard from where they begin.";

/** The bass under the chord from the event given on. */
function bassesFrom(
  chord: ChordHypothesis,
  from: number,
): ChordHypothesis["basses"] {
  const before = chord.basses.filter((each) => each.from <= from).at(-1);
  const after = chord.basses.filter((each) => each.from > from);
  return before === undefined ? after : [{ ...before, from }, ...after];
}

/**
 * The event beginning the beat that the latest event follows, where every event of that beat sounded one pitch class alone and the latest event is the first after the beat.
 * A beat with no event at its start belongs to the beat begun before it.
 */
function loneBeatPassed(heard: Heard): number | undefined {
  const last = heard.eventIndex - 1;
  const only = lonePitchClassOf(soundingAt(heard, last));
  if (only === undefined) return undefined;
  const now = heard.events[heard.eventIndex]?.onset ?? heard.time;
  for (let event = last; event >= 0; event--) {
    if (lonePitchClassOf(soundingAt(heard, event)) !== only) return undefined;
    const at = heard.events[event];
    if (at !== undefined && isBeatStart(at))
      return now > at.onset + at.beatLength - TOLERANCE ? event : undefined;
  }
  return undefined;
}

/** The chord the best path takes at the event, among the hypotheses given. */
function chordOnPathAt(
  { chords, chordPath }: Context,
  event: number,
): ChordHypothesis | undefined {
  const segment = chordPath.find(
    (each) => each.from <= event && event < each.to,
  );
  return chords.find((each) => each.id === segment?.id);
}

/** The chords that open at the latest event from the groups of notes at hand, as described for `openedAtLatest`. */
function openedFromGroups(
  heard: Heard,
  context: Context,
  isAtBoundary: boolean,
  beat: NotesOfBeat,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const counts = (note: ObservedNote) => !isPossibleOrnament(heard, note);
  const lowest = lowestOf(beat.notes);
  const first = Math.max(beat.start, lowest?.eventIndex ?? latest);
  const rootBelow =
    lowest?.eventIndex === latest && latest > beat.start ? lowest : undefined;
  const before = beat.notes.filter((note) => note.eventIndex < first);
  const firstOf = (chord: Chord, isOnBeat: boolean) =>
    (rootBelow !== undefined &&
      pitchClassesOf(chord)[0] === rootBelow.pitchClass) ||
    (isOnBeat && isHeardBeforeItsBass(heard, chord, before))
      ? beat.start
      : first;
  const struck = struckAt(heard, latest);
  const lined = struck.flatMap((note) => previousForOpening(heard, note) ?? []);
  const since = unexplainedSince(context.chords);
  const unexplained =
    since === undefined
      ? []
      : heard.notes.filter((note) => note.eventIndex >= since);
  const isClaimed = (note: ObservedNote) =>
    context.chords.some(
      (each) =>
        (each.start < note.eventIndex ||
          (each.start === note.eventIndex && each.fit === 1)) &&
        covers(each, note.eventIndex) &&
        pitchClassesOf(each.chord).includes(note.pitchClass),
    );
  const isHeardFrom = (note: ObservedNote, start: number) =>
    note.eventIndex >= Math.min(start, beat.start) ||
    note.end > (heard.events[start]?.onset ?? heard.time) + TOLERANCE ||
    lined.includes(note);
  const groupOf = (
    notes: readonly ObservedNote[],
    isOnBeat: boolean,
  ): Group => ({
    notesFrom: (start) => notes.filter((note) => isHeardFrom(note, start)),
    startsOf: (chord) => [
      Math.min(
        firstOf(chord, isOnBeat),
        ...membersAmong(chord, notes)
          .filter((note) => note.eventIndex < beat.start && !isClaimed(note))
          .map((note) => note.eventIndex),
      ),
      firstOf(chord, isOnBeat),
      first,
      latest,
    ],
  });
  // Where the beat's lowest note comes later, a chord whose notes before it are its own is heard both from the beat and from that note.
  const placings = before.length > 0 ? [true, false] : [false];
  const withLined = [...new Set([...beat.notes, ...lined])];
  const groups = [
    beat.notes,
    withLined,
    ...(since === undefined
      ? []
      : [[...new Set([...withLined, ...unexplained])]]),
  ];
  const boundary = isAtBoundary ? latest : undefined;
  // A group that opens only seventh chords from two of their members does not end the search: a wider group may hear the same chords with more of their members.
  let fromTwo: readonly Judgement[] | undefined;
  for (const notes of groups) {
    // Each placing is pruned on its own, so that a chord heard from its bass is not pruned for beginning on a weaker beat than itself heard from the beat.
    const found = placings.map((isOnBeat) => {
      const group = groupOf(notes.filter(counts), isOnBeat);
      return struck.flatMap((trigger) =>
        chordsFrom(heard, trigger, group, context, boundary),
      );
    });
    if (found.every((each) => each.length === 0)) continue;
    const opened = uniqueById(
      found.flatMap((each) =>
        each.length === 0
          ? []
          : withinChangeOfCheapest(heard, each, notes, context),
      ),
    );
    if (fromTwo !== undefined) return withFuller(fromTwo, opened);
    if (!opened.every((each) => isFromTwoMembers(heard, each.hypothesis)))
      return opened;
    fromTwo = opened;
  }
  return fromTwo ?? [];
}

/** Whether a seventh chord is heard from two of its members only. */
function isFromTwoMembers(heard: Heard, chord: ChordHypothesis): boolean {
  const pitchClasses = new Set(
    chord.memberIds.flatMap((id) => noteOf(heard, id)?.pitchClass ?? []),
  );
  return familyOf(chord.chord) === "Seventh" && pitchClasses.size < 3;
}

/** The chords opened from two members, each in place of the same chord opened from a wider group, where there is one. */
function withFuller(
  fromTwo: readonly Judgement[],
  wider: readonly Judgement[],
): readonly Judgement[] {
  return fromTwo.map(
    (each) =>
      wider.find(
        (other) =>
          chordId(other.hypothesis.chord) === chordId(each.hypothesis.chord),
      ) ?? each,
  );
}

/**
 * The note heard just before a struck note that counts with the beat when chords open: the note before it in its line,
 * or, for a bass that starts a new line after a rest, the note before it in the bass part,
 * since a bass that has stopped sounding stays in the listener's imagination while the upper parts go on (Caplin, Cadence, pp. 246, 249),
 * whereas a melodic line is not kept in mind across a long silence (Temperley, The Cognition of Basic Musical Structures, pp. 100–101).
 */
function previousForOpening(
  heard: Heard,
  note: ObservedNote,
): ObservedNote | undefined {
  const before = previousInLine(heard, note);
  return before === undefined && bassAt(heard, note.eventIndex)?.id === note.id
    ? previousInPart(heard, note)
    : before;
}

function uniqueById(found: readonly Judgement[]): readonly Judgement[] {
  return [...new Map(found.map((each) => [each.hypothesis.id, each])).values()];
}

/**
 * Whether the notes of the beat sounding before its lowest note are the chord's own: members, at least one of them, and possible ornaments.
 * The chord may then begin where the beat does as well as at that note, since a change of chord is preferred on the stronger beat (Temperley, 2001, p. 151),
 * as a cadential six-four falls on the stronger beat before the V it delays (Kostka, Payne & Almén, pp. 143–44). The ranking weighs the two.
 */
function isHeardBeforeItsBass(
  heard: Heard,
  chord: Chord,
  notes: readonly ObservedNote[],
): boolean {
  const isMember = (note: ObservedNote) =>
    memberIndexOf(chord, note.pitchClass) !== undefined;
  return (
    notes.some(isMember) &&
    notes.every((note) => isMember(note) || isPossibleOrnament(heard, note))
  );
}

/**
 * Whether the notes of the beat are all one pitch class, which every chord heard sounding has as a member.
 * A lone line or octave is heard within the harmony around it rather than as a chord of its own (Temperley, 2001, p. 159),
 * and naming a harmony from it alone is largely arbitrary (Kostka, Payne & Almén, p. 213), so it opens none and the chord sounding runs through it.
 */
function isCarriedThrough(
  notes: readonly ObservedNote[],
  chords: readonly ChordHypothesis[],
): boolean {
  const only = lonePitchClassOf(notes);
  const sounding = lastHeard(chords).filter((each) => each.status === "Open");
  return (
    only !== undefined &&
    sounding.length > 0 &&
    sounding.every((each) => pitchClassesOf(each.chord).includes(only))
  );
}

/**
 * Where no chord sounds, because a note outside it ended the chord heard last, the chords that a beat of one of its pitch classes carries on.
 * The line goes on implying the harmony heard last, as an unaccompanied melody implies the harmony nearest the one before on the line of fifths
 * while the strong beat rule keeps the harmonic rhythm slow (Temperley, 2001, pp. 151, 159–60). So that chord is heard again from the beat.
 */
function carriedOn(
  heard: Heard,
  beat: NotesOfBeat,
  context: Context,
): readonly Judgement[] {
  const only = lonePitchClassOf(beat.notes);
  const since = unexplainedSince(context.chords);
  if (only === undefined || since === undefined) return [];
  return lastHeard(context.chords)
    .filter(
      (each) => each.end === since && pitchClassesOf(each.chord).includes(only),
    )
    .flatMap((each) => heardAgain(heard, each, beat, context));
}

/** The pitch class of the notes, where they are all of one. */
function lonePitchClassOf(notes: readonly ObservedNote[]): number | undefined {
  const pitchClasses = new Set(notes.map((note) => note.pitchClass));
  const [only] = pitchClasses;
  return pitchClasses.size === 1 ? only : undefined;
}

/** The live chords with no other chord begun since they began: a chord still open from before another chord began is not the chord heard last. */
function lastHeard(
  chords: readonly ChordHypothesis[],
): readonly ChordHypothesis[] {
  const live = chords.filter(isLive);
  return live.filter(
    (each) =>
      !live.some(
        (other) =>
          other.start > each.start &&
          chordId(other.chord) !== chordId(each.chord),
      ),
  );
}

/** The chord heard last, heard again from the beat through the notes of the beat. */
function heardAgain(
  heard: Heard,
  chord: ChordHypothesis,
  beat: NotesOfBeat,
  context: Context,
): readonly Judgement[] {
  const before = chord.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
  const notes = membersAmong(chord.chord, beat.notes);
  // The chord's members heard before it ended tell it as fully as they did then, but it holds none of them, so that it repeats no chord heard since.
  const doubts = doubtsOf(chord.chord, [...before, ...notes], {
    keys: context.keys,
    likeliestKey: context.likeliestKey,
    sounding: soundingAt(heard, heard.eventIndex),
  });
  return judgedOver(
    heard,
    { chord: chord.chord, notes, doubts },
    beat.start,
    context,
  );
}

/**
 * The chords that fall short of the cheapest reading of the notes they open from by less than one more change of chord where that reading begins.
 * Temperley prunes the analyses that fall more than a set value below the best (2001, p. 159),
 * and the price of a change of chord is what the ranking would weigh such a reading against.
 * A chord opening is priced with the least the ranking would charge to reach it from a chord before it, so that the tonic a dominant resolves to,
 * heard without its root, is weighed as the ranking would weigh it.
 * A chord with doubts (see `openingDoubts.ts`) is weighed against the open chords going on through the same notes as well as the chords opening with it.
 * The doubts that depend on the bass are those of the chord over the reading of the bass where it begins that raises the fewest,
 * since the joint path pairs each chord with the bass it fits best, less those that bass sets right in the key likeliest so far,
 * as the opening cannot wait for the keys heard later. The doubt about a chord in root position is left out,
 * since the chord after it may set it right, which cannot be heard yet as the chord opens.
 * A chord without doubts is weighed only against the chords opening with it, since notes just struck, whose length is not yet known,
 * say little yet against the chord going on; the ranking weighs the two as the notes go on.
 */
function withinChangeOfCheapest(
  heard: Heard,
  found: readonly Judgement[],
  notes: readonly ObservedNote[],
  {
    chords,
    linkCostOf,
    basses,
    beatStart,
    likeliestKey,
    isPedalUnder,
  }: Context,
): readonly Judgement[] {
  const bassDoubtsOver = (chord: ChordHypothesis) => {
    const members = chord.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
    const counts = basses(chord.start)
      .filter(({ note }) =>
        hasMemberInBass(chord.chord, note, chord.start, (bass) =>
          isPedalUnder(chord.chord, bass, chord.start),
        ),
      )
      .map(
        ({ note }) =>
          bassDoubtsOf(
            chord.chord,
            members,
            note,
            isNewBass(heard, note, beatStart),
          ).length -
          (note === undefined
            ? 0
            : bassDoubtsSetRight(heard, chord, likeliestKey, note.pitchClass)),
      );
    return counts.length === 0 ? 0 : Math.min(...counts);
  };
  const costOver = (chord: ChordHypothesis) =>
    doubtCostOf(heard, chord) +
    bassDoubtsOver(chord) * changeCostAt(heard, chord.start) +
    notes.reduce((sum, note) => sum + noteCostOf(heard, chord.chord, note), 0);
  const opening = found.map(({ hypothesis }) => ({
    start: hypothesis.start,
    cost:
      changeCostAt(heard, hypothesis.start) +
      costOver(hypothesis) +
      linkCostOf(hypothesis),
  }));
  const going = chords
    .filter((each) => each.status === "Open" && isLive(each))
    .map((each) => ({ start: each.start, cost: costOver(each) }));
  const reachOf = (readings: readonly Reading[]) => {
    const cheapest = readings.reduce((best, each) =>
      each.cost < best.cost ? each : best,
    );
    return cheapest.cost + changeCostAt(heard, cheapest.start) - TOLERANCE;
  };
  const reach = reachOf(opening);
  const doubtedReach = reachOf([...opening, ...going]);
  return found.filter(
    ({ hypothesis }, index) =>
      (opening[index]?.cost ?? Infinity) <
      (hypothesis.doubts.length === 0 && bassDoubtsOver(hypothesis) === 0
        ? reach
        : doubtedReach),
  );
}

/** A way of hearing the notes a chord opens from, by where its chord begins and what it costs over them. */
type Reading = Readonly<{ start: number; cost: number }>;

/** A group of notes chords may open from: the notes a chord beginning at each event is heard from, and the events each chord may begin at, earliest first. */
type Group = Readonly<{
  notesFrom: (start: number) => readonly ObservedNote[];
  startsOf: (chord: Chord) => readonly number[];
}>;

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

function lowestOf(notes: readonly ObservedNote[]): ObservedNote | undefined {
  return notes.reduce<ObservedNote | undefined>(
    (low, note) => (low === undefined || note.midi < low.midi ? note : low),
    undefined,
  );
}

/** Where the last chord ended, while no chord is open. */
function unexplainedSince(
  chords: readonly ChordHypothesis[],
): number | undefined {
  return chords.some((each) => each.status === "Open")
    ? undefined
    : Math.max(0, ...chords.map((each) => each.end ?? 0));
}

/** The chords that open from the notes struck where an earlier span now ends, as if a chord began there. */
function openedAtBoundary(
  heard: Heard,
  context: Context,
  boundary: number,
): readonly Judgement[] {
  const around = soundingAt(heard, boundary).filter(
    (note) => !isPossibleOrnament(heard, note),
  );
  return struckAt(heard, boundary).flatMap((trigger) =>
    chordsFrom(
      heard,
      trigger,
      {
        notesFrom: () => around,
        startsOf: () => [boundary, heard.eventIndex],
      },
      context,
      boundary,
    ),
  );
}

/**
 * The chords containing the struck note that open from the first of the given events where one can, each heard from the notes it is given there.
 * The struck note always counts, since its line has not gone on yet.
 */
function chordsFrom(
  heard: Heard,
  trigger: ObservedNote,
  { notesFrom, startsOf }: Group,
  context: Context,
  boundary: number | undefined,
): readonly Judgement[] {
  return chordsContaining(trigger.spelling).flatMap((chord) => {
    const earliest = earliestReopening(context.chords, chord);
    if (earliest === undefined) return [];
    for (const start of new Set(startsOf(chord))) {
      if (start < earliest) continue;
      const heardFrom = [...new Set([trigger, ...notesFrom(start)])];
      const notes = membersAmong(chord, heardFrom);
      if (
        isMisspelled(chord, heardFrom, notes) ||
        hasNoteOutside(heard, chord, heardFrom, start, (note) =>
          context.isPedalUnder(chord, note, start),
        )
      )
        continue;
      const found = openedFrom(
        heard,
        { chord, notes },
        start,
        context,
        boundary,
      );
      if (found.length > 0) return found;
    }
    return [];
  });
}

/**
 * The earliest event from which the chord may open, or none while it is open with no other chord begun since it began, or as it began on another root.
 * A chord begun after another, or beside one on another root at the same event, follows that chord on the hearing that takes it,
 * since an analysis labels each segment with one root and reaches each segment's root from the best analysis ending in each root before it (Temperley, 2001, pp. 156–57).
 * A rival on the same root begun with the chord labels its segments with the same root, so the hearing passes through no other root first.
 * Beside a rival on another root begun with it, the chord opens again only after its own start, where it can follow that rival.
 */
function earliestReopening(
  chords: readonly ChordHypothesis[],
  chord: Chord,
): number | undefined {
  const known = reopeningsByChords.get(chords) ?? new Map();
  reopeningsByChords.set(chords, known);
  const id = chordId(chord);
  const found = known.has(id) ? known.get(id) : earliestAmong(chords, chord);
  known.set(id, found);
  return found;
}

/** For each list of chords, the earliest event from which each chord may open, by the chord's name, once worked out. */
const reopeningsByChords = new WeakMap<
  readonly ChordHypothesis[],
  Map<string, number | undefined>
>();

function earliestAmong(
  chords: readonly ChordHypothesis[],
  chord: Chord,
): number | undefined {
  const live = chords.filter(isLive);
  const rivalStarts = (instance: ChordHypothesis) =>
    live
      .filter(
        (other) =>
          chordId(other.chord) !== chordId(instance.chord) &&
          (other.start > instance.start ||
            nameOf(other.chord.root) !== nameOf(instance.chord.root)),
      )
      .map((other) => other.start);
  return chords
    .filter(
      (each) =>
        each.status === "Open" && chordId(each.chord) === chordId(chord),
    )
    .reduce<number | undefined>((earliest, instance) => {
      const latestRival = Math.max(...rivalStarts(instance));
      if (earliest === undefined || latestRival < instance.start)
        return undefined;
      return latestRival > instance.start
        ? earliest
        : Math.max(earliest, instance.start + 1);
    }, 0);
}

/** The chord opened from the given event, if its notes there are enough to tell it and its seventh sounds within its span, with the doubts its notes raise. */
function openedFrom(
  heard: Heard,
  { chord, notes }: Omit<Candidate, "doubts">,
  start: number,
  context: Context,
  boundary: number | undefined,
): readonly Judgement[] {
  if (
    !isEnough(chord, notes, context.likeliestKey) ||
    !hasSeventhWithin(heard, chord, notes, start)
  )
    return [];
  const bass = bassAt(heard, start);
  const pedal = isOverPedal(chord, notes, bass) ? bass : undefined;
  const doubts = doubtsOf(chord, notes, {
    keys: context.keys,
    likeliestKey: context.likeliestKey,
    sounding: soundingAt(heard, boundary ?? heard.eventIndex).filter(
      (note) => note !== pedal,
    ),
  });
  return judgedOver(heard, { chord, notes, doubts }, start, context);
}

/**
 * Whether a chord with a seventh has it sounding within its span from the given event, rather than only in the note before in a line.
 * A seventh is a dissonance of its own chord, which resolves as the chord gives way (Kostka, Payne & Almén, p. 254),
 * so a note that has already moved on by then is no seventh of the chord that follows.
 */
function hasSeventhWithin(
  heard: Heard,
  chord: Chord,
  notes: readonly ObservedNote[],
  start: number,
): boolean {
  const seventh = pitchClassesOf(chord)[3];
  const family = familyOf(chord);
  if (seventh === undefined || (family !== "Seventh" && family !== "Ninth"))
    return true;
  const onset = heard.events[start]?.onset ?? heard.time;
  return notes.some(
    (note) =>
      note.pitchClass === seventh &&
      (note.eventIndex >= start || note.end > onset),
  );
}

/** What chords open among: the chords so far, the readings of the bass at each event, and the keys being heard. */
type Context = Readonly<{
  chords: readonly ChordHypothesis[];
  basses: BassChoices;
  keys: readonly Key[];
  /** The key on the best path of keys at the event before, if there is one. */
  likeliestKey: Key | undefined;
  /** The best path of chords as it stood after the event before the latest. */
  chordPath: readonly Segment[];
  /** The first event of the latest event's beat. */
  beatStart: number;
  /** What a path pays, at least, to take the chord up straight after a chord that may come before it (see `linkCostFinder`). */
  linkCostOf: (chord: ChordHypothesis) => number;
  /** Whether the note is struck in the bass on the pitch class of a pedal point heard beneath the chords above it, for a chord beginning at the event given. */
  isPedalBass: (note: ObservedNote, start: number) => boolean;
  /** Whether the note is such a pedal struck again with the chord beginning at the event given sounding above it (see `isSoundingAbove`). */
  isPedalUnder: (chord: Chord, note: ObservedNote, start: number) => boolean;
}>;

/**
 * What a path pays at least to pass to a chord from one of the chords that may come just before it, those ending where it begins or still open:
 * the ranking's links of resolution and harmonic variance. A dominant tends to resolve to its tonic (Burstein & Straus, p. 163),
 * and a chord heard in part is weighed by how near its root lies to the chord before (Temperley, 2001, p. 152).
 */
function linkCostFinder(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chords: readonly ChordHypothesis[],
): (chord: ChordHypothesis) => number {
  const resolution = resolutionCostsAmong(hypotheses);
  const variance = varianceCostsAmong(heard, hypotheses);
  return (chord) => {
    const before = chords.filter(
      (each) =>
        isLive(each) &&
        each.start < chord.start &&
        (each.end === undefined || each.end === chord.start),
    );
    if (before.length === 0) return 0;
    const resolved = resolution(chord, changeCostAt(heard, chord.start));
    const varied = variance(chord);
    return Math.min(
      ...before.map((each) => resolved(each.id) + varied(each.id)),
    );
  };
}

/** A chord about to open: the notes it is heard from, and its doubts apart from those that depend on its bass, which the joint path prices (see `openingDoubts.ts`). */
type Candidate = Readonly<{
  chord: Chord;
  notes: readonly ObservedNote[];
  doubts: readonly number[];
}>;

/** A note that may be heard as the bass where a chord begins. */
type BassChoice = Readonly<{ note: ObservedNote | undefined }>;

type BassChoices = (event: number) => readonly BassChoice[];

/**
 * The bass notes that bass hypotheses likely at each event hear there, one for each pitch class, the observed bass first.
 * Where no bass hypothesis covers the event, the observed bass alone.
 */
function bassChoicesFinder(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
): BassChoices {
  const basses = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Bass" ? [each] : [],
  );
  return (event) => {
    const observed = bassAt(heard, event);
    const choices = new Map<number | undefined, BassChoice>([
      [observed?.pitchClass, { note: observed }],
    ]);
    const likely = basses.filter(
      (each) => covers(each, event) && isBassLikelyAt(each.id, event),
    );
    for (const bass of likely) {
      const note = noteOf(heard, bass.noteId);
      if (!choices.has(note?.pitchClass))
        choices.set(note?.pitchClass, { note });
    }
    return [...choices.values()];
  };
}

/**
 * Whether a note the chord would be heard from lies outside it, though it sounds within the chord's span. Every such note that has not shown itself
 * to be a possible ornament must be a member, since it is no embellishing tone (Temperley, 2001, pp. 151–52; Kostka, Payne & Almén, p. 186).
 * A bass held into the chord's start is left to the rule on basses, since chords are heard over a pedal point outside them (Kostka, Payne & Almén, p. 210).
 * So is a pedal heard beneath the chords above it and struck again with the chord sounding above it: it may be restruck rather than held, and the chords above decorate it (p. 210; Burstein & Straus, p. 286).
 * Notes of one pitch class struck just now with at least three of the chord's members, above its bass, are let through:
 * an accented dissonance, such as a suspension or appoggiatura, sounds as its chord arrives and delays the chord's full arrival until it resolves
 * (Kostka, Payne & Almén, pp. 195, 205; Burstein & Straus, p. 197), and whether it resolves shows only once its line goes on.
 */
function hasNoteOutside(
  heard: Heard,
  chord: Chord,
  notes: readonly ObservedNote[],
  start: number,
  isPedalBass: (note: ObservedNote) => boolean,
): boolean {
  const pitchClasses = pitchClassesOf(chord);
  const bass = bassAt(heard, start);
  const onset = heard.events[start]?.onset ?? heard.time;
  const outside = notes.filter(
    (note) =>
      !pitchClasses.includes(note.pitchClass) &&
      !isPedalBass(note) &&
      (note.eventIndex >= start ||
        (note !== bass && note.end > onset + TOLERANCE)),
  );
  return (
    outside.length > 0 && !isAccentedDissonance(heard, notes, outside, start)
  );
}

/** Whether the notes outside a chord are of one pitch class, struck above the bass at the latest event where the chord begins, with at least three of its members. */
function isAccentedDissonance(
  heard: Heard,
  notes: readonly ObservedNote[],
  outside: readonly ObservedNote[],
  start: number,
): boolean {
  const struck = notes.filter((note) => note.eventIndex === start);
  const members = new Set(
    struck
      .filter((note) => !outside.includes(note))
      .map((note) => note.pitchClass),
  );
  return (
    start === heard.eventIndex &&
    new Set(outside.map((note) => note.pitchClass)).size === 1 &&
    outside.every(
      (note) => struck.includes(note) && note !== bassAt(heard, start),
    ) &&
    members.size >= 3
  );
}

/** Whether the notes leave out the third of a triad or seventh chord, so that they do not tell its quality. */
function lacksThird(chord: Chord, notes: readonly ObservedNote[]): boolean {
  const third = pitchClassesOf(chord)[1];
  return (
    (isTriad(chord) || familyOf(chord) === "Seventh") &&
    !notes.some((note) => note.pitchClass === third)
  );
}

function isTriad(chord: Chord): boolean {
  return chord.quality === "Major" || chord.quality === "Minor";
}

/** Whether a note has the pitch class of one of the chord's members but is spelled as another chord's note. */
function isMisspelled(
  chord: Chord,
  notes: readonly ObservedNote[],
  members: readonly ObservedNote[],
): boolean {
  const pitchClasses = pitchClassesOf(chord);
  return notes.some(
    (note) => pitchClasses.includes(note.pitchClass) && !members.includes(note),
  );
}

/** The notes spelled as members of the chord, so that a diminished seventh chord, say, is not heard from notes spelled for another. */
function membersAmong(
  chord: Chord,
  notes: readonly ObservedNote[],
): readonly ObservedNote[] {
  const members = spelledMembers(chord).map(nameOf);
  return notes.filter((note) => members.includes(nameOf(note.spelling)));
}

/**
 * Whether the notes are enough to tell the chord, given the key heard as likeliest: two of its pitch classes, as for any triad (Temperley, 2001, p. 140; Schultz et al., 2018, p. 68);
 * three for a seventh chord, its seventh among them; four for a ninth chord, with its seventh and ninth;
 * and three for an augmented sixth chord, with its bass and the augmented sixth above it.
 * The sources give no such counts, so these are choices of the analysis.
 * The dominant seventh chord of that key is enough from its root and seventh: neither can be left out without losing the sound of the seventh chord,
 * while the fifth is the member most often left out and the third is not rarely (Kostka, Payne & Almén, p. 224), and the key supplies the third.
 * The dominant seventh chord of another key is a secondary dominant in the key heard, told by its altered notes (pp. 258–259),
 * which its root and seventh alone do not hold, so it needs three members like any other seventh chord.
 * How usual a reading of the notes the chord is, is left to the ranking (see `openingDoubts.ts`).
 */
function isEnough(
  chord: Chord,
  notes: readonly ObservedNote[],
  key: Key | undefined,
): boolean {
  const heard = new Set(notes.map((note) => note.pitchClass));
  const members = pitchClassesOf(chord);
  const family = familyOf(chord);
  if (family === "Ninth")
    return heard.size >= 4 && members.slice(3).every((each) => heard.has(each));
  if (family === "AugmentedSixth")
    return (
      heard.size >= 3 &&
      heard.has(members[0] as number) &&
      heard.has(members.at(-1) as number)
    );
  const seventh = members[3];
  if (seventh === undefined) return heard.size >= 2;
  return (
    heard.has(seventh) &&
    (heard.size >= 3 ||
      (heard.has(members[0] as number) &&
        key !== undefined &&
        equals(dominantSeventhOf(key), chord)))
  );
}

/**
 * The chord judged through every event from the start to the latest, or from the latest alone if an earlier note contradicts it.
 * While the analysis assumes the bass is a chord member, a chord cannot begin where its bass is not one.
 * A chord heard without its third begins only over its root.
 */
function heldFrom(
  heard: Heard,
  candidate: Candidate,
  start: number,
  context: Context,
): readonly Judgement[] {
  for (const from of new Set([start, heard.eventIndex])) {
    const found = judgedOver(heard, candidate, from, context);
    if (found.length > 0) return found;
  }
  return [];
}

/**
 * The chord judged through every event from the given one to the latest, where some reading of the bass there may stand under it,
 * and where it is still open or, when asked, where its span has ended since, with the doubts its notes raise.
 */
function judgedOver(
  heard: Heard,
  { chord, notes, doubts }: Candidate,
  from: number,
  { basses, isPedalBass, isPedalUnder }: Context,
  isEndedKept = false,
): readonly Judgement[] {
  if (
    !basses(from).some(({ note }) =>
      hasMemberInBass(chord, note, from, (bass) =>
        isPedalUnder(chord, bass, from),
      ),
    )
  )
    return [];
  const bassNotes = basses(from).map(({ note }) => note);
  const judged = judgedFrom(
    heard,
    { ...initial(heard, { chord, notes }, from, bassNotes), doubts },
    from,
    (note) => isPedalBass(note, from),
  );
  if (judged.hypothesis.status === "Open")
    return [{ ...judged, hypothesis: opened(judged.hypothesis) }];
  return isEndedKept && judged.hypothesis.status === "Ended" ? [judged] : [];
}

/** The chord judged through every event from the given one to the latest, with a pedal point struck again beneath it left out. */
function judgedFrom(
  heard: Heard,
  hypothesis: ChordHypothesis,
  from: number,
  isPedalBass: (note: ObservedNote) => boolean,
): Judgement {
  let judged: Judgement = { hypothesis, tolerated: [], resolved: [] };
  const tolerated = [];
  const resolved = [];
  for (let event = from; event <= heard.eventIndex; event++) {
    judged = judgeEvent(heard, judged.hypothesis, event, isPedalBass);
    tolerated.push(...judged.tolerated);
    resolved.push(...judged.resolved);
  }
  return { hypothesis: judged.hypothesis, tolerated, resolved };
}

/** Whether the bass note is struck within the beat, rather than held or struck again from before it. */
function isNewBass(
  heard: Heard,
  bass: ObservedNote | undefined,
  beatStart: number,
): boolean {
  return (
    bass !== undefined &&
    bass.eventIndex >= beatStart &&
    previousInPart(heard, bass)?.midi !== bass.midi
  );
}

/** Whether the bass may stand under the chord where it begins: a member, a bass held into it, or a pedal point heard beneath the chords above it, which decorate it (Kostka, Payne & Almén, p. 210; Burstein & Straus, p. 286). */
function hasMemberInBass(
  chord: Chord,
  bass: ObservedNote | undefined,
  start: number,
  isPedalBass: (note: ObservedNote) => boolean,
): boolean {
  return (
    !assumptions.isBassAChordMember ||
    bass === undefined ||
    bass.eventIndex < start ||
    isPedalBass(bass) ||
    memberIndexOf(chord, bass.pitchClass) !== undefined
  );
}

/**
 * Whether the chord sounds above the note where it is struck: every other note sounding there is a member, and at least two of its pitch classes sound.
 * A pedal point is decorated by the chords sounding above it (Burstein & Straus, p. 286), and is itself the tone outside them (Kostka, Payne & Almén, p. 210),
 * while two pitch classes are the fewest that open a triad (Temperley, 2001, pp. 140, 148).
 */
function isSoundingAbove(
  heard: Heard,
  chord: Chord,
  note: ObservedNote,
): boolean {
  const members = pitchClassesOf(chord);
  const above = soundingAt(heard, note.eventIndex).filter(
    (each) => each !== note,
  );
  return (
    above.every((each) => members.includes(each.pitchClass)) &&
    new Set(above.map((each) => each.pitchClass)).size >= 2
  );
}

/** A chord as it opens, named over the likely reading of the bass that is its member, until the joint path of chords and the bass hears the bass under it. */
function initial(
  heard: Heard,
  { chord, notes }: Omit<Candidate, "doubts">,
  start: number,
  bassNotes: readonly (ObservedNote | undefined)[],
): ChordHypothesis {
  const hypothesis: ChordHypothesis = {
    kind: "Chord",
    id: `chord:${start}:${chordId(chord)}`,
    layer: "Harmony",
    label: symbolOf(chord),
    claim: "",
    pattern: entryOf(chord.quality),
    start,
    end: undefined,
    status: "Open",
    fit: 0,
    restsOn: [],
    reasons: [],
    chord,
    basses: [],
    memberIds: notes
      .filter((note) => note.eventIndex < start)
      .map((note) => note.id),
    pending: [],
    doubts: [],
  };
  return withBassesUnder(
    heard,
    hypothesis,
    openingBassUnder(heard, chord, start, bassNotes),
  );
}

function opened(hypothesis: ChordHypothesis): ChordHypothesis {
  return {
    ...hypothesis,
    reasons: [
      {
        condition: chordConditions.member,
        isMet: true,
        noteIds: hypothesis.memberIds,
      },
    ],
  };
}
