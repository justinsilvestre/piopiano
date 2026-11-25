/**
 * The order of chords offered behind others in the chords row, below the chords heard and their rivals, so that a folded row hides the least usual first.
 * A chord without its root sounding is the less usual hearing: an incomplete triad almost always leaves out its fifth, and a chord missing its root may be heard as another chord
 * (Kostka, Payne & Almén, *Tonal Harmony*, p. 121), and a seventh chord cannot leave out its root without losing its character (p. 224).
 */
import { type Comparable, compare } from "#core/compare.ts";
import type {
  Analysis,
  AnalysisNote,
} from "#state/harmonicAnalysis/analysis.ts";
import { heardUntil, spanUntil } from "#state/harmonicAnalysis/belief.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";
import { overlaps } from "#state/page/harmonicAnalysis/chordGroups.ts";

/**
 * Finds what orders a chord offered behind another among the others: one whose chord a bar placed before it already shows over the same music comes last,
 * and of the rest, one whose root sounds within its span comes before one whose root is only implied, then the one that begins first, then the one offered first.
 * Every other bar gets the same key, so that it keeps its order.
 */
export function copyOrderFinder(
  analysis: Analysis,
  eventIndex: number,
  bars: readonly Shown[],
): (bar: Shown) => Comparable {
  const until = heardUntil(analysis, eventIndex);
  const isRootHeard = rootHeardFinder(analysis, until);
  const keyOf = (bar: Shown): readonly number[] => [
    isRootHeard(bar) ? 0 : 1,
    bar.belief.span.start,
    bar.belief.emergedAt,
  ];
  const isAhead = (one: Shown, other: Shown) =>
    !isCopy(one) ||
    compare(
      [...keyOf(one), one.belief.hypothesis.id],
      [...keyOf(other), other.belief.hypothesis.id],
    ) < 0;
  const spanOf = (bar: Shown) => spanUntil(bar.belief.span, until);
  const isRepeat = (bar: Shown) =>
    bars.some(
      (other) =>
        other !== bar &&
        chordOf(other.belief.hypothesis.label) ===
          chordOf(bar.belief.hypothesis.label) &&
        overlaps(spanOf(other), spanOf(bar)) &&
        isAhead(other, bar),
    );
  return (bar) =>
    isCopy(bar) ? [isRepeat(bar) ? 1 : 0, ...keyOf(bar)] : [0, 0, 0, 0];
}

/** Whether the bar is a chord offered behind another with a bar of its own, rather than a tail joined to it. */
export function isCopy(bar: Shown): boolean {
  return (
    bar.belief.hypothesis.offeredBehind !== undefined && bar.isTail !== true
  );
}

/** Finds whether a chord's root sounds within its span as heard by the given time, or the root cannot be read from the chord's name. */
function rootHeardFinder(
  analysis: Analysis,
  until: number,
): (bar: Shown) => boolean {
  const notes = analysis.notes ?? [];
  const longest = longestNoteOf(analysis);
  return ({ belief }) => {
    const root = rootPitchClassOf(belief.hypothesis.label);
    if (root === undefined) return true;
    const { start, end } = spanUntil(belief.span, until);
    for (let index = firstFrom(notes, end) - 1; index >= 0; index--) {
      const note = notes[index] as AnalysisNote;
      if (note.onset < start - longest) break;
      if (note.end > start && note.midi % 12 === root) return true;
    }
    return false;
  };
}

/** The index of the first note that begins at or after the given time, in notes ordered by when they begin. */
function firstFrom(notes: readonly AnalysisNote[], time: number): number {
  let low = 0;
  let high = notes.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((notes[middle]?.onset ?? 0) < time) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** By the record the analysis is read from, whose notes are the same however far it has grown, or else by the analysis. */
const longestByAnalysis = new WeakMap<object, number>();

function longestNoteOf(analysis: Analysis): number {
  const source = analysis.record ?? analysis;
  const known = longestByAnalysis.get(source);
  if (known !== undefined) return known;
  const longest = Math.max(
    0,
    ...(analysis.notes ?? []).map((note) => note.end - note.onset),
  );
  longestByAnalysis.set(source, longest);
  return longest;
}

/** The pitch class of the root a chord symbol such as "F♯ø7/A" names, if it names one. */
function rootPitchClassOf(label: string): number | undefined {
  const found = /^([A-G])([♯♭𝄪𝄫]?)/u.exec(label);
  if (found === null) return undefined;
  const [, letter = "C", accidental = ""] = found;
  return pitchClassOf({ letter, alter: ALTERS[accidental] ?? 0 });
}

const ALTERS: Readonly<Record<string, number>> = {
  "♯": 1,
  "♭": -1,
  "𝄪": 2,
  "𝄫": -2,
};

/** The chord a symbol such as "F♯ø7/A" names, its root and quality, without its bass. */
function chordOf(label: string): string {
  return label.replace(/\/[A-G][♯♭𝄪𝄫]*$/u, "");
}
