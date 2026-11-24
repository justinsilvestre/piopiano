/**
 * A dominant held over its root, read from the chord path rather than from the notes, so that the notes that embellish it do not hide it.
 * Neighbour and passing notes and appoggiaturas sound against the harmony they embellish (Kostka, Payne and Almén, Tonal Harmony, 8th ed., pp. 205–206),
 * and over a pedal the harmonies above embellish the one the pedal holds (p. 210; Burstein and Straus, Concise Introduction to Tonal Harmony, p. 286),
 * so it is the chord layer, which hears them as embellishments, that says which harmony holds a stretch.
 * The key layer reads the chord path as it stood after the event before (Temperley, The Cognition of Basic Musical Structures, p. 219),
 * and only its chords and the bass members under them.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { ObservedEvent } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  type Chord,
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * The dominant triad is major and the dominant seventh chord a major–minor seventh chord, in major and minor keys alike (Kostka, Payne and Almén, pp. 62, 65).
 * Ninth chords are most often dominant ninths, whose ninth can often be heard as a nonchord tone (pp. 426–427), so they count as the dominant too.
 */
const DOMINANT_QUALITIES: readonly Quality[] = [
  "Major",
  "DominantSeventh",
  "DominantNinth",
  "DominantMinorNinth",
];

const TOLERANCE = 1e-6;

/**
 * A stretch of the chord path: its chord, whether the chord's root is in the bass throughout it,
 * the pitch class in the bass where one member is the bass throughout it, and when it begins and ends, in whole notes.
 */
export type PathChord = Readonly<{
  id: string;
  label: string;
  chord: Chord;
  isOverRoot: boolean;
  bassPitchClass: number | undefined;
  start: number;
  end: number;
}>;

/** A key segment's place, in whole notes. */
export type Span = Readonly<{ start: number; end: number }>;

/**
 * The chord on the path that holds a dominant over its root through the segment, where the segment before is held by a dominant on the same root as well,
 * or undefined. The two segments are needed for the dominant to be sustained, as the dominant harmony a section goes on with is (Burstein and Straus, p. 493).
 * A chord holds a segment when it sounds at the segment's start and, with any dominant on the same root sounding after it, lasts more than half the segment.
 * Chords are heard to begin on strong beats (Temperley's strong beat rule, The Cognition of Basic Musical Structures, p. 150), and a segment begins on one,
 * so the chord at its start is its harmony; that it must last more than half the segment is a choice, not from a source.
 * A triad, a seventh chord and a ninth chord on the same root count as one dominant, and a six-four chord over its root as part of it (see `dominantHolding`).
 */
export function heldDominantChordOf(
  path: readonly PathChord[],
  span: Span,
  spanBefore: Span,
): PathChord | undefined {
  const held = dominantHolding(path, span);
  const heldBefore = dominantHolding(path, spanBefore);
  return held !== undefined &&
    heldBefore !== undefined &&
    rootOf(held) === rootOf(heldBefore)
    ? held
    : undefined;
}

/**
 * Whether the major triad the path holds is a tonic rather than a dominant: the chord on the path just before the triad first arrives is a dominant over its root a fifth above.
 * A chord that its own dominant precedes is tonicized, given the emphasis of a tonic (Kostka, Payne and Almén, p. 256).
 * The dominant of the key a fifth below is the same triad as that key's tonic and sounds like it, so a composer who means it as that dominant most often adds its seventh (p. 257).
 * A seventh or ninth chord is never read as a tonic here.
 * Once the triad has arrived, the chords on its root and the chords over its root in the bass belong to it,
 * since the chords above a pedal embellish the harmony the pedal holds (p. 210).
 */
export function isTonicizedTriad(
  path: readonly PathChord[],
  held: PathChord,
): boolean {
  if (held.chord.quality !== "Major") return false;
  const root = rootOf(held);
  const earlier = path.slice(0, path.indexOf(held)).reverse();
  let arrival = -1;
  for (const [index, each] of earlier.entries()) {
    if (rootOf(each) === root) arrival = index;
    else if (each.bassPitchClass !== root) break;
  }
  const before = earlier[arrival + 1];
  return (
    before !== undefined &&
    isDominantOverRoot(before) &&
    rootOf(before) === (root + 7) % 12
  );
}

/** The stretches of the chord path from the first event given to the latest, and the one before them, with the chords they hold, as the hypotheses held say. */
export function pathChordsOf(
  path: readonly Segment[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
  events: readonly ObservedEvent[],
  fromEvent: number,
): readonly PathChord[] {
  const first = path.findIndex((each) => each.to > fromEvent);
  if (first === -1) return [];
  return path.slice(Math.max(0, first - 1)).flatMap((each) => {
    const found = hypotheses.get(each.id);
    if (found?.kind !== "Chord") return [];
    const start = events[each.from]?.onset ?? 0;
    const members = new Set(
      found.basses
        .filter(
          (bass, index) =>
            bass.from < each.to &&
            (found.basses[index + 1]?.from ?? Infinity) > each.from,
        )
        .map((bass) => bass.member),
    );
    const [member] = members;
    return [
      {
        id: found.id,
        label: found.label,
        chord: found.chord,
        isOverRoot: found.basses.every(
          (bass, index) =>
            bass.member === 0 ||
            bass.from >= each.to ||
            (found.basses[index + 1]?.from ?? Infinity) <= each.from,
        ),
        bassPitchClass:
          members.size === 1 && member !== undefined
            ? pitchClassesOf(found.chord)[member]
            : undefined,
        start,
        end: events[each.to]?.onset ?? start,
      },
    ];
  });
}

/**
 * The dominant that holds the segment, if one does: the chord at its start, or the dominant a six-four chord at its start elaborates.
 * A six-four chord over the dominant's root is part of the dominant held.
 * Between two statements of a root-position triad, a six-four over its root elaborates it, as in V–(I⁶₄)–V, the pedal six-four (Kostka, Payne and Almén, pp. 139–140),
 * and the cadential six-four over the dominant's root has, with the V it resolves to, a dominant function (p. 135).
 */
function dominantHolding(
  path: readonly PathChord[],
  span: Span,
): PathChord | undefined {
  const at = path.findIndex(
    (each) =>
      each.start <= span.start + TOLERANCE && each.end > span.start + TOLERANCE,
  );
  const opening = at === -1 ? undefined : dominantElaboratedAt(path, at);
  if (opening === undefined) return undefined;
  const root = rootOf(opening);
  const covered = path.reduce(
    (sum, each) =>
      (isDominantOverRoot(each) && rootOf(each) === root) ||
      isSixFourOver(each, root)
        ? sum +
          Math.max(
            0,
            Math.min(each.end, span.end) - Math.max(each.start, span.start),
          )
        : sum,
    0,
  );
  return covered > (span.end - span.start) / 2 + TOLERANCE
    ? opening
    : undefined;
}

/** The chord at the index if it is a dominant over its root, or else the dominant that the six-fours over its root running up to the index follow. */
function dominantElaboratedAt(
  path: readonly PathChord[],
  at: number,
): PathChord | undefined {
  const chord = path[at];
  if (chord === undefined) return undefined;
  if (isDominantOverRoot(chord)) return chord;
  const bass = chord.bassPitchClass;
  if (bass === undefined || !isSixFourOver(chord, bass)) return undefined;
  let before = at - 1;
  while (before >= 0 && isSixFourOver(path[before] as PathChord, bass))
    before--;
  const dominant = path[before];
  return dominant !== undefined &&
    isDominantOverRoot(dominant) &&
    rootOf(dominant) === bass
    ? dominant
    : undefined;
}

/** Whether the chord is a major or minor triad with its fifth, the given pitch class, in the bass throughout. */
function isSixFourOver({ chord, bassPitchClass }: PathChord, root: number) {
  return (
    (chord.quality === "Major" || chord.quality === "Minor") &&
    bassPitchClass === root &&
    pitchClassesOf(chord)[2] === root
  );
}

function isDominantOverRoot({ chord, isOverRoot }: PathChord): boolean {
  return isOverRoot && DOMINANT_QUALITIES.includes(chord.quality);
}

/** The pitch class of the chord's root. */
export function rootOf({ chord }: PathChord): number {
  return pitchClassesOf(chord)[0] ?? 0;
}
