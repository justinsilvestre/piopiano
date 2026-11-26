/**
 * The gaps in the analysis (see `copiesOverGaps.ts`) whose notes decorate the chord heard after them, and so are not a chord of their own.
 * A note that is not a member of the chord it sounds against is a nonchord tone (Kostka, Payne & Almén, p. 185),
 * and one left by step is a passing tone, a neighbour or an appoggiatura (pp. 186, 195, 205–06).
 * Embellishing tones are left out in naming the harmony (Burstein & Straus, p. 128),
 * and an accented one delays the arrival of the chord it resolves into, which is the chord it decorates (p. 285).
 * A chord-span is preferred to begin on a strong beat, so a note there goes with the chord that follows it (Temperley, *Cognition*, p. 151).
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  isOfferedBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import type { CopyOverGap } from "#state/harmonicAnalysis/engine/layers/chords/copiesOverGaps.ts";
import {
  type Heard,
  nextInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  isStep,
  modulo,
  type PitchClass,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  chordEntries,
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * A gap whose notes decorate the chord heard after it, with that chord, and with the copy over the gap of the same chord, if there is one.
 * `isHeardFromGap` says whether the chord is heard from the gap's start; otherwise the gap is left without a chord.
 */
export type DecoratedGap = Readonly<{
  gapStart: number;
  gapEnd: number;
  after: ChordHypothesis;
  copy: ChordHypothesis | undefined;
  isHeardFromGap: boolean;
}>;

/**
 * The gaps found under copies over them whose struck notes each belong to a chord heard after the gap, or step into one of its members,
 * where no event of the gap strikes a full triad.
 * A gap event that strikes a triad whose notes step onward is an embellishing chord, which is named as a chord (Burstein & Straus, pp. 329–30),
 * so such a gap is not taken as decorating the next chord.
 * The chord after the gap is the one a copy over it copies from a later beat, where the copy is offered for that reason, and otherwise each chord of the analysis's own beginning where the gap ends.
 * That chord is heard from the gap's start where a copy over the gap is the same chord, where the chord before the gap is the same chord,
 * or where the meter accents the gap's first event more strongly than the chord's first event, as an accented embellishing tone belongs to the chord it resolves into (Burstein & Straus, p. 285; Temperley, *Cognition*, p. 151).
 * The chord before the gap is the one the best path took at the event before the gap, as the path stood after the event before the latest; reading it off the path is a choice of the analysis.
 */
export function decoratedGaps(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  gaps: readonly CopyOverGap[],
  chordPath: readonly Segment[],
): readonly DecoratedGap[] {
  return gaps.flatMap((gap) =>
    chordsAfter(hypotheses, gap)
      .filter((after) => isDecorationOf(heard, gap, after))
      .map((after) => {
        const copy = gaps.find(
          (other) =>
            other.gapStart === gap.gapStart &&
            chordId(other.copy.chord) === chordId(after.chord),
        )?.copy;
        const before = chordBefore(hypotheses, chordPath, gap.gapStart);
        const isHeardFromGap =
          copy !== undefined ||
          (before !== undefined &&
            chordId(before.chord) === chordId(after.chord)) ||
          weightAt(heard, gap.gapStart) > weightAt(heard, openingOf(after));
        return {
          gapStart: gap.gapStart,
          gapEnd: gap.gapEnd,
          after,
          copy,
          isHeardFromGap,
        };
      }),
  );
}

/** Whether the gap holds struck notes that a decorated gap given also holds, so that no copy opens over them. */
export function isDecorated(
  decorated: readonly DecoratedGap[],
  { gapStart, gapEnd }: CopyOverGap,
): boolean {
  return decorated.some(
    (each) => each.gapStart < gapEnd && gapStart < each.gapEnd,
  );
}

/**
 * Whether the notes struck from the first event given up to the second decorate a live chord of the analysis's own beginning at the second,
 * by the same test as a gap's notes, so that they are not a chord of their own.
 */
export function isDecoratingChordAfter(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  stretch: Stretch,
): boolean {
  return [...hypotheses.values()].some(
    (each) =>
      each.kind === "Chord" &&
      isOwnLive(each) &&
      each.start === stretch.gapEnd &&
      isDecorationOf(heard, stretch, each),
  );
}

type Stretch = Readonly<{ gapStart: number; gapEnd: number }>;

/**
 * The live chords of the analysis's own heard after the gap: the chords a copy over it copies from a later beat (see `behindEarlierBeat.ts`),
 * or else those beginning where the gap ends.
 */
function chordsAfter(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  { copy, gapEnd }: CopyOverGap,
): readonly ChordHypothesis[] {
  const copied = (copy.behind?.reasons ?? []).flatMap((reason) => {
    const leader = hypotheses.get(reason.leaderId);
    return reason.rule === "earlierBeat" &&
      leader?.kind === "Chord" &&
      isOwnLive(leader) &&
      leader.start >= gapEnd
      ? [leader]
      : [];
  });
  if (copied.length > 0) return copied;
  return [...hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" && isOwnLive(each) && each.start === gapEnd
      ? [each]
      : [],
  );
}

/**
 * Whether every note struck in the gap is a member of the chord, or is followed in its line, within the gap or where the chord opens, by a member a step away,
 * and no event of the gap strikes a full triad.
 */
function isDecorationOf(
  heard: Heard,
  { gapStart, gapEnd }: Stretch,
  after: ChordHypothesis,
): boolean {
  const members = pitchClassesOf(after.chord);
  const opening = openingOf(after);
  const isMember = (note: ObservedNote) => members.includes(note.pitchClass);
  const leadsIn = (note: ObservedNote) => {
    const next = nextInLine(heard, note);
    return (
      next !== undefined &&
      (next.eventIndex < gapEnd || next.eventIndex === opening) &&
      isStep(note.midi, next.midi) &&
      isMember(next)
    );
  };
  for (let event = gapStart; event < gapEnd; event++) {
    const struck = struckAt(heard, event);
    if (strikesTriad(struck)) return false;
    if (!struck.every((note) => isMember(note) || leadsIn(note))) return false;
  }
  return true;
}

/** The semitones above the root of the third and fifth of each kind of triad. */
const TRIADS = chordEntries
  .filter((entry) => entry.family === "Triad")
  .map((entry) => entry.members.slice(1).map((member) => member.semitones));

function strikesTriad(notes: readonly ObservedNote[]): boolean {
  const pitchClasses = new Set<PitchClass>(
    notes.map((note) => note.pitchClass),
  );
  return [...pitchClasses].some((root) =>
    TRIADS.some((intervals) =>
      intervals.every((semitones) =>
        pitchClasses.has(modulo(root + semitones, 12)),
      ),
    ),
  );
}

/** The chord of the analysis's own that the best path takes at the event before the gap. */
function chordBefore(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chordPath: readonly Segment[],
  gapStart: number,
): ChordHypothesis | undefined {
  const segment = chordPath.find(
    (each) => each.from < gapStart && gapStart - 1 < each.to,
  );
  const chord = segment === undefined ? undefined : hypotheses.get(segment.id);
  return chord?.kind === "Chord" ? chord : undefined;
}

/** The event the chord was opened at, before any gap was heard as part of it. */
function openingOf(chord: ChordHypothesis): number {
  return chord.openedAt ?? chord.start;
}

function weightAt(heard: Heard, event: number): number {
  return heard.events[event]?.metricWeight ?? 0;
}

function isOwnLive(chord: ChordHypothesis): boolean {
  return !isOfferedBehind(chord) && isLive(chord);
}
