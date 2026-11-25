/**
 * Pedal points, read from the joint path of chords and the bass (see `chordBassRanking.ts`).
 * A pedal point begins as a chord tone, becomes a tone outside the harmonies as they change around it, and ends as a chord tone
 * once the harmony agrees with it again; it may be struck again, and it is most often the tonic or the dominant (Kostka, Payne & Almén, p. 210).
 * It usually lies in the bass and embellishes a tonic or dominant chord heard where it begins and ends (Burstein & Straus, p. 286).
 * The harmonies above a pedal seem to embellish it rather than it them, whether or not they hold its pitch class, as the IV above the tonic pedal
 * in Example 13-9 does (p. 210). A lone I–(IV⁶₄)–I or V–(I⁶₄)–V over a held bass is the pedal six-four, a pattern of its own (pp. 139–140).
 * So a pedal is heard where the bass the best path takes stays on one pitch class, held or struck again, from a chord on that root,
 * the tonic or the dominant of a key that may be heard there, the one the best path of keys takes if it can, on beneath chords of the best path
 * on other roots, unless the only one is a six-four over it. It is confirmed once a chord on its root begins over it again, and is no pedal if the bass leaves it before then.
 * A pedal is one reading over its whole span, given again at each event from the best paths, as a held harmony is (see `heldChordHypotheses.ts`).
 * It rests on the chord it begins in, the first chord above it, the chord on its root that it returns to, and the key, and is as likely as they are.
 */
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
  isLive,
  type KeyHypothesis,
  type PedalHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassAt,
  type Heard,
  noteOf,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  nameOf,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { noLongerGiven } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  embellishmentConditions,
  OPEN_EMBELLISHMENT_FIT,
  pedalConditions,
  pedalPoint,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

/** The dominant lies a perfect fifth, seven semitones, above the tonic. */
const FIFTH = 7;

/** The best paths a pedal is read from. */
type PedalPaths = Readonly<{
  chords: readonly Segment[];
  basses: readonly Segment[];
  keys: readonly Segment[];
  /** The other keys kept, the likeliest first. */
  otherKeyIds: readonly string[];
}>;

/** A stretch of the bass path on one pitch class, with the notes it takes and whether it still sounds at the latest event. */
type Run = Readonly<{
  pitchClass: number;
  from: number;
  to: number;
  notes: readonly Readonly<{ id: number; from: number }>[];
  isOngoing: boolean;
}>;

type Placed = Readonly<{ segment: Segment; chord: ChordHypothesis }>;

/**
 * The pedals the best paths give now, from the stretches of the bass that end after the hindsight's start, or after the start of a pedal not yet settled,
 * and every earlier pedal within the hindsight that they no longer give, closed.
 */
export function pedalsHeard(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: Readonly<{ Chord?: Ranking; Bass?: Ranking; Key?: Ranking }>,
  horizon: number,
): readonly PedalHypothesis[] {
  const known = ofKinds(hypotheses, ["Pedal"]);
  const after = Math.min(
    horizon,
    ...known.flatMap((each) =>
      isLive(each) && (each.end ?? Infinity) > horizon ? [each.start] : [],
    ),
  );
  const basses = bassesFrom(
    heard,
    hypotheses,
    rankings.Bass?.best ?? [],
    after,
  );
  const from = basses[0]?.from ?? after;
  const paths: PedalPaths = {
    chords: (rankings.Chord?.best ?? []).filter((each) => each.to > from),
    basses,
    keys: rankings.Key?.best ?? [],
    otherKeyIds: [...(rankings.Key?.alternatives ?? [])]
      .sort((one, other) => one.shortfall - other.shortfall)
      .map((each) => each.id),
  };
  const found = new Map(
    runsOf(heard, hypotheses, paths.basses)
      .filter((run) => run.to > after)
      .flatMap((run) => pedalOf(heard, hypotheses, paths, run) ?? [])
      .map((each) => [each.id, each] as const),
  );
  const lost = known.flatMap((each) =>
    each.kind === "Pedal" &&
    isLive(each) &&
    !found.has(each.id) &&
    (each.end ?? Infinity) > horizon
      ? [{ ...each, status: "Closed" as const, reasons: [noLongerGiven] }]
      : [],
  );
  return [...found.values(), ...lost];
}

/**
 * The part of the bass path a pedal ending after the given event may lie in: from the first reading that ends after it,
 * and back through the readings before it on the same pitch class.
 */
function bassesFrom(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  basses: readonly Segment[],
  after: number,
): readonly Segment[] {
  const pitchClassOfStep = (segment: Segment | undefined) => {
    const bass = hypotheses.get(segment?.id ?? "");
    return bass?.kind === "Bass"
      ? noteOf(heard, bass.noteId)?.pitchClass
      : undefined;
  };
  let first = basses.findIndex((each) => each.to > after);
  if (first < 0) return [];
  const pitchClass = pitchClassOfStep(basses[first]);
  while (first > 0 && pitchClassOfStep(basses[first - 1]) === pitchClass)
    first--;
  return basses.slice(first);
}

/**
 * The stretches of the bass path on one pitch class, held or struck again, across any rest where the path hears no bass,
 * since a pedal may be struck again (Kostka, Payne & Almén, p. 210).
 */
function runsOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  basses: readonly Segment[],
): readonly Run[] {
  const runs: Run[] = [];
  for (const segment of basses) {
    const bass = hypotheses.get(segment.id);
    const note = bass?.kind === "Bass" ? noteOf(heard, bass.noteId) : undefined;
    if (bass === undefined || note === undefined) continue;
    const last = runs.at(-1);
    const isOngoing = bass.end === undefined && segment.to > heard.eventIndex;
    const taken = { id: note.id, from: segment.from };
    if (last?.pitchClass === note.pitchClass)
      runs[runs.length - 1] = {
        ...last,
        to: segment.to,
        notes: last.notes.some((each) => each.id === note.id)
          ? last.notes
          : [...last.notes, taken],
        isOngoing,
      };
    else
      runs.push({
        pitchClass: note.pitchClass,
        from: segment.from,
        to: segment.to,
        notes: [taken],
        isOngoing,
      });
  }
  return runs;
}

/** The pedal the stretch of the bass makes, if it makes one. */
function pedalOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  paths: PedalPaths,
  run: Run,
): PedalHypothesis | undefined {
  const over = paths.chords.flatMap((segment) => {
    const chord = hypotheses.get(segment.id);
    return chord?.kind === "Chord" &&
      segment.from < run.to &&
      segment.to > run.from
      ? [{ segment, chord }]
      : [];
  });
  const isOnRoot = ({ chord }: Placed) =>
    pitchClassesOf(chord.chord)[0] === run.pitchClass;
  const isSixFourOver = ({ chord }: Placed) =>
    pitchClassesOf(chord.chord)[2] === run.pitchClass;
  const firstIndex = over.findIndex(
    (each) =>
      isOnRoot(each) &&
      keyOfPedalAt(hypotheses, paths, run.pitchClass, startOf(each, run)) !==
        undefined,
  );
  const first = over[firstIndex];
  if (first === undefined) return undefined;
  const above = over.slice(firstIndex + 1);
  const leavingIndex = above.findIndex((each) => !isOnRoot(each));
  const leaving = above[leavingIndex];
  const chordsAbove = above.filter((each) => !isOnRoot(each));
  // A lone six-four over the bass between hearings of the chord on it is the pedal six-four, left to the embellishing chords.
  const isPedalSixFour =
    chordsAbove.length === 1 && leaving !== undefined && isSixFourOver(leaving);
  if (leaving === undefined || isPedalSixFour) return undefined;
  const returning = above.slice(leavingIndex + 1).find(isOnRoot);
  if (returning === undefined && !run.isOngoing) return undefined;
  const start = startOf(first, run);
  const key = keyOfPedalAt(hypotheses, paths, run.pitchClass, start);
  if (key === undefined) return undefined;
  const notes = run.notes.filter(
    (each, index) =>
      each.from >= start || (run.notes[index + 1]?.from ?? Infinity) > start,
  );
  return opened(heard, {
    run,
    start,
    key,
    noteIds: notes.map((each) => each.id),
    grounds: [first, leaving, returning],
  });
}

const startOf = ({ segment }: Placed, run: Run) =>
  Math.max(segment.from, run.from);

/**
 * The key heard at the event whose tonic or dominant the pitch class is: the one the best path of keys takes there if it is such a key,
 * or else the likeliest other key kept that covers the event.
 */
function keyOfPedalAt(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  { keys, otherKeyIds }: PedalPaths,
  pitchClass: number,
  event: number,
): KeyHypothesis | undefined {
  const taken = keys.find((each) => each.from <= event && event < each.to);
  return [taken?.id, ...otherKeyIds]
    .flatMap((id) => {
      const key = hypotheses.get(id ?? "");
      return key?.kind === "Key" && covers(key, event) ? [key] : [];
    })
    .find((key) => {
      const tonic = pitchClassOf(key.key.tonic);
      return pitchClass === tonic || pitchClass === modulo(tonic + FIFTH, 12);
    });
}

type Opening = Readonly<{
  run: Run;
  start: number;
  key: KeyHypothesis;
  noteIds: readonly number[];
  grounds: readonly [Placed, Placed, Placed | undefined];
}>;

function opened(
  heard: Heard,
  { run, start, key, noteIds, grounds: [first, leaving, returning] }: Opening,
): PedalHypothesis {
  const note = noteOf(heard, noteIds[0] ?? -1);
  const name = note === undefined ? "" : nameOf(note.spelling);
  const degree =
    run.pitchClass === pitchClassOf(key.key.tonic) ? "tonic" : "dominant";
  return {
    kind: "Pedal",
    id: `pedal:${run.pitchClass}:${start}`,
    layer: "Melody",
    label: "Ped",
    claim: `${name} in the bass is a pedal point on the ${degree} of ${keyName(key.key)}, decorated by the chords above it.`,
    pattern: pedalPoint,
    start,
    end: run.isOngoing ? undefined : run.to,
    status: run.isOngoing ? "Open" : "Ended",
    fit: returning === undefined ? OPEN_EMBELLISHMENT_FIT : 1,
    restsOn: [
      first.chord.id,
      leaving.chord.id,
      ...(returning === undefined ? [] : [returning.chord.id]),
      key.id,
    ],
    reasons: [
      {
        condition: pedalConditions.begins,
        isMet: true,
        noteIds: noteIds.slice(0, 1),
        via: first.chord.id,
      },
      {
        condition: pedalConditions.leftOut,
        isMet: true,
        noteIds: [],
        via: leaving.chord.id,
      },
      {
        condition: embellishmentConditions.left.Pedal,
        isMet: returning !== undefined,
        ...(returning === undefined ? { isPending: true } : {}),
        noteIds: [],
        ...(returning === undefined ? {} : { via: returning.chord.id }),
      },
    ],
    chord: first.chord.chord,
    pitchClass: run.pitchClass,
    noteIds,
    key: key.key,
  };
}

/**
 * Finds the notes of the live pedals a chord sounds above: those of pedals that begin before it and go on where it begins.
 * A chord on the pedal's own root agrees with the pedal rather than sounding above it.
 */
export function pedalNotesFinder(
  hypotheses: Iterable<Hypothesis>,
): (chord: ChordHypothesis) => ReadonlySet<number> {
  const pedals = [...hypotheses].flatMap((each) =>
    each.kind === "Pedal" && isLive(each) ? [each] : [],
  );
  return (chord) =>
    new Set(
      pedals.flatMap((pedal) =>
        pedal.start < chord.start &&
        (pedal.end === undefined || chord.start < pedal.end) &&
        pitchClassesOf(chord.chord)[0] !== pedal.pitchClass
          ? pedal.noteIds
          : [],
      ),
    );
}

/**
 * Finds whether a note strikes a live pedal again: a note of the pedal's pitch class, struck after the pedal begins and before it ends,
 * in whatever octave, beneath other notes sounding and with none below it. A pedal may be struck again rather than held, and the harmonies above it change (Kostka, Payne & Almén, p. 210).
 * A restrike beneath only the notes of the chord the pedal began in is not one: there the harmony agrees with the pedal again, so the pedal is that chord's tone (p. 210),
 * as the tonic is in the bass where the dominant's notes recur over it at a cadence (p. 211).
 */
export function pedalRestrikeFinder(
  heard: Heard,
  hypotheses: Iterable<Hypothesis>,
): (note: ObservedNote) => boolean {
  const pedals = [...hypotheses].flatMap((each) =>
    each.kind === "Pedal" && isLive(each) ? [each] : [],
  );
  return (note) => {
    const sounding = soundingAt(heard, note.eventIndex);
    const above = sounding.filter(
      (each) => each.pitchClass !== note.pitchClass,
    );
    return (
      above.length > 0 &&
      sounding.every((each) => each.midi >= note.midi) &&
      pedals.some(
        (pedal) =>
          pedal.pitchClass === note.pitchClass &&
          pedal.start < note.eventIndex &&
          (pedal.end === undefined || note.eventIndex < pedal.end) &&
          !isWithin(pedal.chord, above),
      )
    );
  };
}

/**
 * Finds whether a note strikes the bass again where a pedal may begin, before any pedal is heard, beneath a chord beginning at the event given:
 * a note of the pitch class the bass had just before, in whatever octave, beneath other notes sounding and with none below it,
 * where the bass on that pitch class began under a chord on it as its root, which began before the chord above,
 * and the pitch class is the tonic or the dominant of the key likeliest, or that chord is the tonic or the dominant chord of another key kept.
 * A pedal begins as a chord tone and becomes a tone outside the harmonies as they change around it, may be struck again rather than held,
 * and is most often the tonic or the dominant (Kostka, Payne & Almén, p. 210); it embellishes a tonic or dominant chord heard where it begins (Burstein & Straus, p. 286).
 * While the key is in doubt, the chord the pedal begins in shows which key's tonic or dominant it is, as a pedal already heard is read in a key kept other than the likeliest.
 * So the first chord that leaves it out may be heard above it, while a chord heard before the pedal's own chord does not go on over it:
 * where the dominant's notes recur over the tonic's arrival in the bass, they are suspensions rather than chords above a pedal (Kostka, Payne & Almén, p. 211).
 * A restrike beneath only the notes of the chord on its root is not one, as for a pedal already heard.
 */
export function firstRestrikeFinder(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  keys: Readonly<{ likeliest: Key | undefined; kept: readonly Key[] }>,
): (note: ObservedNote, chordStart: number) => boolean {
  const { likeliest } = keys;
  const tonic =
    likeliest === undefined ? undefined : pitchClassOf(likeliest.tonic);
  const isTonicOrDominant = (pitchClass: number) =>
    tonic !== undefined &&
    (pitchClass === tonic || pitchClass === modulo(tonic + FIFTH, 12));
  const isPedalChord = (chord: Chord) =>
    isTonicOrDominant(pitchClassesOf(chord)[0] ?? -1) ||
    keys.kept.some((key) => isTonicOrDominantChordOf(chord, key));
  const chordOnRootAt = (pitchClass: number, event: number) =>
    chords.find(
      (each) =>
        covers(each, event) && pitchClassesOf(each.chord)[0] === pitchClass,
    );
  return (note, chordStart) => {
    if (bassAt(heard, note.eventIndex - 1)?.pitchClass !== note.pitchClass)
      return false;
    const sounding = soundingAt(heard, note.eventIndex);
    const above = sounding.filter(
      (each) => each.pitchClass !== note.pitchClass,
    );
    if (above.length === 0 || sounding.some((each) => each.midi < note.midi))
      return false;
    for (let event = note.eventIndex - 1; event >= 0; event--) {
      if (bassAt(heard, event)?.pitchClass !== note.pitchClass) return false;
      const chord = chordOnRootAt(note.pitchClass, event);
      if (chord !== undefined)
        return (
          chord.start < chordStart &&
          isPedalChord(chord.chord) &&
          !isWithin(chord.chord, above)
        );
    }
    return false;
  };
}

/**
 * Whether the chord is the key's tonic triad, in the key's mode, or its dominant, a major triad or a dominant seventh on the fifth degree,
 * which is major in a minor key as well (Kostka, Payne & Almén, p. 65).
 */
function isTonicOrDominantChordOf(chord: Chord, key: Key): boolean {
  const root = pitchClassesOf(chord)[0];
  const tonic = pitchClassOf(key.tonic);
  if (root === tonic)
    return chord.quality === (key.mode === "Major" ? "Major" : "Minor");
  return (
    root === modulo(tonic + FIFTH, 12) &&
    (chord.quality === "Major" || chord.quality === "DominantSeventh")
  );
}

/**
 * Whether a note sounding at the event is a pedal point there, as the chords preferred so far hear the music up to it:
 * the lowest note sounding, beneath notes of other pitch classes, on the tonic or the dominant of the key,
 * where the bass has stayed on its pitch class, held or struck again, since a chord on it as its root, and the notes above it are not all of that chord.
 * A pedal begins as a chord tone, becomes a tone outside the harmonies as they change around it, may be struck again rather than held,
 * and is most often the tonic or the dominant (Kostka, Payne & Almén, p. 210); it embellishes a tonic or dominant chord heard where it begins (Burstein & Straus, p. 286).
 * Beneath only the notes of the chord on its root, the harmony agrees with it, so it is that chord's tone there (Kostka, Payne & Almén, p. 210).
 */
export function isPedalOnPath(
  heard: Heard,
  { note, event }: Readonly<{ note: ObservedNote; event: number }>,
  key: Key | undefined,
  chordAt: (event: number) => ChordHypothesis | undefined,
): boolean {
  const tonic = key === undefined ? undefined : pitchClassOf(key.tonic);
  if (
    tonic === undefined ||
    (note.pitchClass !== tonic && note.pitchClass !== modulo(tonic + FIFTH, 12))
  )
    return false;
  const sounding = soundingAt(heard, event);
  const above = sounding.filter((each) => each.pitchClass !== note.pitchClass);
  if (above.length === 0 || sounding.some((each) => each.midi < note.midi))
    return false;
  for (let each = event; each >= 0; each--) {
    if (bassAt(heard, each)?.pitchClass !== note.pitchClass) return false;
    const chord = chordAt(each)?.chord;
    if (chord !== undefined && pitchClassesOf(chord)[0] === note.pitchClass)
      return !isWithin(chord, above);
  }
  return false;
}

function isWithin(chord: Chord, notes: readonly ObservedNote[]): boolean {
  const members = pitchClassesOf(chord);
  return notes.every((each) => members.includes(each.pitchClass));
}
