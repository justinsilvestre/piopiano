/**
 * The chord a piece opens on, where it is one a listener can take for the tonic: a major or minor triad over its root at the first downbeat.
 * Phrases typically begin on a root-position tonic triad (Burstein and Straus, Concise Introduction to Tonal Harmony, pp. 112 and 122),
 * and a phrase that begins on the dominant does so as an upbeat, so that the tonic falls on the downbeat (Kostka, Payne and Almén, Tonal Harmony, 8th ed., pp. 171 and 180).
 * The first downbeat is the first beat of the first complete measure: a piece may begin with an anacrusis, an incomplete measure leading to it (Burstein and Straus, p. 37).
 * The first chord is a tonic or a dominant triad, and a dominant triad comes before the downbeat (Kostka, Payne and Almén, p. 180),
 * so where a chord sounds before the downbeat, the downbeat's triad is the opening tonic only where that first chord is the same triad or its dominant.
 * Its root is the tonic the opening suggests: a labelling of the keys that begins on another tonic, in either mode, pays one change of key (see `keySearch.ts`).
 * Temperley allows that a "primacy factor" may act at a piece's start, and notes that a first-note rule could be added to his model as a preference rule,
 * which he leaves aside (The Cognition of Basic Musical Structures, p. 193); the charge is the cost of a change of key (KPR 2, p. 188).
 * A dominant triad at the downbeat suggests no key, since a phrase that begins on the dominant begins before the downbeat.
 * The chord is read from the chord path as held after the event before, by its symbol and its member in the bass only.
 * The bass is the lowest voice of the texture (Kostka, Payne and Almén, p. 21 and glossary, p. 655), so a note sounding alone is a melody with no bass under it.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type {
  BassUnder,
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

const TOLERANCE = 1e-6;

/** The opening chord's hypothesis, its label, its bass note, and the pitch class of its root, the tonic the opening suggests. */
export type OpeningChord = Readonly<{
  chordId: string;
  label: string;
  bassNoteId: number;
  tonic: number;
}>;

/**
 * The chord the chord path holds at the first downbeat, once a second measure has begun and the path held reaches the downbeat,
 * where it is a major or minor triad over its root; otherwise undefined.
 */
export function openingChordOf(
  heard: Heard,
  held: ReadonlyMap<string, Hypothesis>,
  chordPath: readonly Segment[],
): OpeningChord | undefined {
  const downbeat = downbeatEventOf(heard);
  if (downbeat === undefined || soundingAt(heard, downbeat).length < 2)
    return undefined;
  const chord = chordAt(held, chordPath, downbeat);
  const bass =
    chord === undefined ? undefined : bassUnderAt(chord.basses, downbeat);
  if (
    chord === undefined ||
    bass?.noteId === undefined ||
    !isTriadOverRoot(chord, bass)
  )
    return undefined;
  const upbeat = upbeatChordOf(heard, held, chordPath, downbeat);
  if (upbeat !== undefined && !isSameOrDominant(upbeat, chord))
    return undefined;
  return {
    chordId: chord.id,
    label: chord.label,
    bassNoteId: bass.noteId,
    tonic: pitchClassOf(chord.chord.root),
  };
}

/** The last event at or before the first downbeat, once a second measure has begun. */
function downbeatEventOf(heard: Heard): number | undefined {
  const downbeat = firstDownbeatOf(heard);
  if (downbeat === undefined) return undefined;
  let found: number | undefined;
  for (const event of heard.events)
    if (event.onset <= downbeat + TOLERANCE) found = event.index;
  return found;
}

/**
 * When the first complete measure begins, in whole notes, known once a second measure has begun:
 * the first event's time if its measure began there and lasted a whole measure, and otherwise the second measure's start.
 */
function firstDownbeatOf(heard: Heard): number | undefined {
  const [first] = heard.events;
  if (first === undefined) return undefined;
  const second = heard.events.find(
    (event) => event.measureStart > first.measureStart + TOLERANCE,
  );
  if (second === undefined) return undefined;
  const isFirstComplete =
    Math.abs(first.onset - first.measureStart) < TOLERANCE &&
    second.measureStart - first.measureStart >= first.measureLength - TOLERANCE;
  return isFirstComplete ? first.onset : second.measureStart;
}

/** The chord hypothesis on the chord path whose span holds the event. */
function chordAt(
  held: ReadonlyMap<string, Hypothesis>,
  chordPath: readonly Segment[],
  event: number,
): ChordHypothesis | undefined {
  for (const { id } of chordPath) {
    const each = held.get(id);
    if (
      each?.kind === "Chord" &&
      each.start <= event &&
      (each.end === undefined || event < each.end)
    )
      return each;
  }
  return undefined;
}

/** The chord on the chord path at the first event before the downbeat where two notes or more sound, if there is one. */
function upbeatChordOf(
  heard: Heard,
  held: ReadonlyMap<string, Hypothesis>,
  chordPath: readonly Segment[],
  downbeat: number,
): ChordHypothesis | undefined {
  for (let event = 0; event < downbeat; event++)
    if (soundingAt(heard, event).length >= 2)
      return chordAt(held, chordPath, event);
  return undefined;
}

/** Whether the chord before the downbeat is the downbeat's triad, or the major triad or dominant seventh chord a fifth above its root (KPA pp. 62, 65). */
function isSameOrDominant(
  upbeat: ChordHypothesis,
  downbeat: ChordHypothesis,
): boolean {
  const root = pitchClassOf(upbeat.chord.root);
  const tonic = pitchClassOf(downbeat.chord.root);
  if (root === tonic) return upbeat.chord.quality === downbeat.chord.quality;
  return (
    root === (tonic + 7) % 12 &&
    (upbeat.chord.quality === "Major" ||
      upbeat.chord.quality === "DominantSeventh")
  );
}

function isTriadOverRoot(chord: ChordHypothesis, bass: BassUnder): boolean {
  const quality = chord.chord.quality;
  return (quality === "Major" || quality === "Minor") && bass.member === 0;
}

function bassUnderAt(
  basses: readonly BassUnder[],
  event: number,
): BassUnder | undefined {
  let found: BassUnder | undefined;
  for (const each of basses) if (each.from <= event) found = each;
  return found;
}
