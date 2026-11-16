/**
 * Opening chord hypotheses. A struck note opens the chords it shares two members with among the notes around it,
 * even where an open chord could take it as a member or a decoration: hearing a new chord and hearing the old one decorated are rival hypotheses.
 * A chord already open opens again only once another chord has begun since, or where a span ends with another of its members in the bass.
 * A major or minor triad heard from two notes needs its root among them, since an incomplete triad almost never leaves out its root (Kostka, Payne & Almén, p. 121).
 * Any other chord opens only from notes that are not all notes of one major or minor triad, which would point to that triad instead,
 * A seventh chord needs three members, its seventh among them; a ninth chord four, with its seventh and ninth;
 * and an augmented sixth chord three, with its bass and the augmented sixth above it.
 * The span reaches back to the earliest of those notes that no chord has as a member, as far as the notes since then let the chord hold.
 * Where a chord's span ends, every note struck there can open chords, even one already open over a longer span with another member in the bass,
 * so that I–V–I⁶ is heard as three chords as well as one tonic decorated by the notes of V.
 * This holds too where a span's end is moved back, once a decoration in it turns out to be none.
 */

import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import {
  boundedAt,
  type Judgement,
  judgeEvent,
  struckAt,
} from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassAt,
  type Heard,
  noteOf,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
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
  wordsFor,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * The chords that open at the latest event, each as judged through the notes of its span so far,
 * and the chords that open where a span's end was placed or moved back at this event.
 */
export function openedChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
): readonly Judgement[] {
  const chords = [...hypotheses.values()].filter(
    (each) => each.kind === "Chord",
  );
  const boundaries = boundariesPlaced(chords, before, heard.eventIndex);
  const basses = bassChoicesFinder(heard, hypotheses, isBassLikelyAt);
  const found = new Map<string, Judgement>();
  const opened = [
    ...openedAtLatest(heard, chords, basses, boundaries.has(heard.eventIndex)),
    ...[...boundaries]
      .filter((boundary) => boundary < heard.eventIndex)
      .flatMap((boundary) => openedAtBoundary(heard, chords, basses, boundary)),
  ];
  for (const judged of opened)
    if (!hypotheses.has(judged.hypothesis.id))
      found.set(judged.hypothesis.id, judged);
  return [...found.values()];
}

/**
 * The open chords read as ending where a newly opened chord begins: each keeps its own hypothesis, in which the new chord's notes decorate it,
 * and gains a rival that stops there, so that the two chords can follow one another.
 */
export function boundedRivals(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  opened: readonly ChordHypothesis[],
): readonly ChordHypothesis[] {
  const open = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" && each.status === "Open" ? [each] : [],
  );
  return opened.flatMap((chord) =>
    open
      .filter(
        (each) =>
          each.start < chord.start &&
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
    each.kind === "Chord" ? [each] : [],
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

function openedAtLatest(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  basses: BassChoices,
  isAtBoundary: boolean,
): readonly Judgement[] {
  const open = chords.filter((each) => each.status === "Open");
  const triggers = struckAt(heard, heard.eventIndex);
  const boundary = isAtBoundary ? heard.eventIndex : undefined;
  for (const around of stretchesAround(heard, chords, open.length === 0)) {
    const found = triggers.flatMap((trigger) =>
      chordsFrom(heard, trigger, around, { chords, basses }, boundary),
    );
    if (found.length > 0) return found;
  }
  return [];
}

/** The chords that open from the notes struck where an earlier span now ends, as if a chord began there. */
function openedAtBoundary(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  basses: BassChoices,
  boundary: number,
): readonly Judgement[] {
  const around = soundingAt(heard, boundary);
  return struckAt(heard, boundary).flatMap((trigger) =>
    chordsFrom(heard, trigger, around, { chords, basses }, boundary),
  );
}

function chordsFrom(
  heard: Heard,
  trigger: ObservedNote,
  around: readonly ObservedNote[],
  { chords, basses }: Context,
  boundary: number | undefined,
): readonly Judgement[] {
  const isClaimed = (note: ObservedNote) =>
    chords.some(
      (each) =>
        each.start < note.eventIndex &&
        covers(each, note.eventIndex) &&
        pitchClassesOf(each.chord).includes(note.pitchClass),
    );
  const bass = boundary === undefined ? undefined : bassAt(heard, boundary);
  const hasRivalSince = (instance: ChordHypothesis) =>
    chords.some(
      (other) =>
        isLive(other) &&
        other.start > instance.start &&
        chordId(other.chord) !== chordId(instance.chord),
    );
  const isOpen = (chord: Chord) =>
    chords.some(
      (each) =>
        each.status === "Open" &&
        chordId(each.chord) === chordId(chord) &&
        isOverObservedBass(heard, each) &&
        !hasRivalSince(each) &&
        (bass === undefined ||
          memberIndexOf(chord, bass.pitchClass) === each.bassMember),
    );
  return chordsContaining(trigger.spelling).flatMap((chord) => {
    const notes = membersAmong(chord, [trigger, ...around]);
    if (isOpen(chord) || !isEnough(chord, notes)) return [];
    const start = Math.min(
      boundary ?? heard.eventIndex,
      ...notes
        .filter((note) => !isClaimed(note))
        .map((note) => note.eventIndex),
    );
    return heldFrom(heard, chord, notes, start, basses);
  });
}

/** Whether the chord was opened over the observed bass, rather than over another reading of the bass that only rivals it. */
export function isOverObservedBass(
  heard: Heard,
  chord: ChordHypothesis,
): boolean {
  const bass = bassAt(heard, chord.start);
  const member =
    bass === undefined
      ? undefined
      : memberIndexOf(chord.chord, bass.pitchClass);
  return (member ?? 0) === chord.bassMember;
}

/** What chords open among: the chords so far, and the readings of the bass at each event. */
type Context = Readonly<{
  chords: readonly ChordHypothesis[];
  basses: BassChoices;
}>;

/** A note that may be heard as the bass where a chord begins, and the bass hypotheses that hear it so. */
type BassChoice = Readonly<{
  note: ObservedNote | undefined;
  bassIds: readonly string[];
}>;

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
      [observed?.pitchClass, { note: observed, bassIds: [] }],
    ]);
    const likely = basses.filter(
      (each) => covers(each, event) && isBassLikelyAt(each.id, event),
    );
    for (const bass of likely) {
      const note = noteOf(heard, bass.noteId);
      const known = choices.get(note?.pitchClass);
      choices.set(note?.pitchClass, {
        note: known?.note ?? note,
        bassIds: [...(known?.bassIds ?? []), bass.id],
      });
    }
    return [...choices.values()];
  };
}

/**
 * The notes a struck note can open chords with, from the closest at hand to the widest: those sounding,
 * then also those just before the struck notes in their lines, then, while no chord is open, every note since the last chord ended.
 * The engine looks no further than the first that opens a chord.
 */
function stretchesAround(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  isNoChordOpen: boolean,
): readonly (readonly ObservedNote[])[] {
  const latest = heard.eventIndex;
  const sounding = soundingAt(heard, latest);
  const before = struckAt(heard, latest).flatMap(
    (note) => previousInLine(heard, note) ?? [],
  );
  const since = Math.max(0, ...chords.map((each) => each.end ?? 0));
  const unexplained = heard.notes.filter((note) => note.eventIndex >= since);
  const lined = [...new Set([...sounding, ...before])];
  return isNoChordOpen
    ? [sounding, lined, [...new Set([...lined, ...unexplained])]]
    : [sounding, lined];
}

/** The notes spelled as members of the chord, so that a diminished seventh chord, say, is not heard from notes spelled for another. */
function membersAmong(
  chord: Chord,
  notes: readonly ObservedNote[],
): readonly ObservedNote[] {
  const members = spelledMembers(chord).map(nameOf);
  return notes.filter((note) => members.includes(nameOf(note.spelling)));
}

function isEnough(chord: Chord, notes: readonly ObservedNote[]): boolean {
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
  if (seventh !== undefined && (heard.size < 3 || !heard.has(seventh)))
    return false;
  const isCommon = chord.quality === "Major" || chord.quality === "Minor";
  if (isCommon && heard.size === 2) return heard.has(members[0] as number);
  return heard.size >= 2 && (isCommon || !isWithinMajorOrMinorTriad(heard));
}

/** Whether the pitch classes are all notes of a single major or minor triad. */
function isWithinMajorOrMinorTriad(pitchClasses: ReadonlySet<number>): boolean {
  return Array.from({ length: 12 }, (_, root) => [
    [root, root + 4, root + 7],
    [root, root + 3, root + 7],
  ])
    .flat()
    .some((triad) => {
      const members = triad.map((each) => each % 12);
      return [...pitchClasses].every((each) => members.includes(each));
    });
}

/**
 * The chord judged through every event from the start to the latest, or from the latest alone if an earlier note contradicts it.
 * While the analysis assumes the bass is a chord member, a chord cannot begin where its bass is not one.
 */
function heldFrom(
  heard: Heard,
  chord: Chord,
  notes: readonly ObservedNote[],
  start: number,
  basses: BassChoices,
): readonly Judgement[] {
  for (const from of new Set([start, heard.eventIndex])) {
    const found = basses(from)
      .filter(({ note }) => hasMemberInBass(chord, note, from))
      .flatMap((choice) => {
        const judged = judgedFrom(
          heard,
          initial(heard, chord, notes, from, choice),
          from,
        );
        return judged.hypothesis.status === "Open"
          ? [{ ...judged, hypothesis: opened(judged.hypothesis) }]
          : [];
      });
    if (found.length > 0) return found;
  }
  return [];
}

/** The chord judged through every event from the given one to the latest. */
function judgedFrom(
  heard: Heard,
  hypothesis: ChordHypothesis,
  from: number,
): Judgement {
  let judged: Judgement = { hypothesis, tolerated: [] };
  const tolerated = [];
  for (let event = from; event <= heard.eventIndex; event++) {
    judged = judgeEvent(heard, judged.hypothesis, event);
    tolerated.push(...judged.tolerated);
  }
  return { hypothesis: judged.hypothesis, tolerated };
}

function hasMemberInBass(
  chord: Chord,
  bass: ObservedNote | undefined,
  start: number,
): boolean {
  return (
    !assumptions.isBassAChordMember ||
    bass === undefined ||
    bass.eventIndex < start ||
    memberIndexOf(chord, bass.pitchClass) !== undefined
  );
}

/**
 * A chord as it opens over one reading of the bass. The chord over the observed bass keeps the plain id,
 * and a chord over another reading adds the bass note to it, so that both can be held at once.
 */
function initial(
  heard: Heard,
  chord: Chord,
  notes: readonly ObservedNote[],
  start: number,
  { note: lowest, bassIds }: BassChoice,
): ChordHypothesis {
  const observed = bassAt(heard, start);
  const variant =
    lowest === undefined || lowest.pitchClass === observed?.pitchClass
      ? ""
      : `/${nameOf(lowest.spelling)}`;
  const memberInBass =
    lowest === undefined ? undefined : memberIndexOf(chord, lowest.pitchClass);
  // Over a held bass outside it, as over a pedal point, a chord is named without an inversion.
  const bass = memberInBass === undefined ? undefined : lowest;
  const bassMember = memberInBass ?? 0;
  const words = wordsFor(chord);
  const label = symbolOf(chord, bass?.spelling);
  const inversion =
    lowest === undefined
      ? ""
      : bass === undefined
        ? `, over a held ${nameOf(lowest.spelling)}`
        : label === symbolOf(chord)
          ? ""
          : `, with ${nameOf(bass.spelling)} in the bass`;
  return {
    kind: "Chord",
    id: `chord:${start}:${chordId(chord)}${variant}`,
    layer: "Harmony",
    label,
    claim: `The notes here form a ${words}${inversion}.`,
    pattern: entryOf(chord.quality),
    start,
    end: undefined,
    status: "Open",
    fit: 0,
    restsOn: bassIds,
    reasons: [],
    chord,
    bassMember,
    memberIds: notes
      .filter((note) => note.eventIndex < start)
      .map((note) => note.id),
    pending: [],
  };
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
