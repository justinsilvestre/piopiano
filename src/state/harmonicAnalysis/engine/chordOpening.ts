/**
 * Opening chord hypotheses. A struck note opens the chords it shares two members with among the notes of its beat,
 * even where an open chord could take it as a member or a decoration: hearing a new chord and hearing the old one decorated are rival hypotheses.
 * A note that a step soon follows in its line may be an ornament, so it does not count toward the members a chord needs to open (Temperley, 2001, pp. 151–52).
 * Any other note held into a chord's start above the bass must be one of its members, and no note heard with it may be spelled as another chord's note with a member's sound.
 * A chord already open opens again only once another chord has begun since, or where a span ends with another of its members in the bass.
 * A major or minor triad heard from two notes needs its root among them, since an incomplete triad almost never leaves out its root (Kostka, Payne & Almén, p. 121).
 * The member an incomplete triad leaves out is usually its fifth (pp. 82, 121), and leaving out the third gives a hollow sonority that part writing avoids
 * (Burstein & Straus, p. 167). So a root and a fifth alone open only the triad whose third belongs to the scale of a key being heard,
 * only where no note outside the triad sounds as it begins, and only with the root lowest: a fourth above the bass would make a six-four chord,
 * which does not stand in for a root-position triad (Kostka, p. 133). A seventh chord heard without its third opens on the same terms.
 * Where the third then heard is the other one, the triad with that third is heard from where the first began.
 * A root and a minor third alone open the minor triad only where its fifth belongs to the scale of the key heard as likeliest,
 * since in any other key those two notes belong to a diminished triad, which two notes do not open, so no rival reading stands beside it.
 * Any other chord opens only from notes that are not all notes of one major or minor triad, which would point to that triad instead,
 * A seventh chord needs three members, its seventh among them and sounding within its span; a ninth chord four, with its seventh and ninth;
 * and an augmented sixth chord three, with its bass and the augmented sixth above it.
 * The span begins where the beat does, or where the beat's lowest note is struck if that comes later,
 * and reaches back before the beat to the earliest of its notes that no chord has as a member, as far as the notes since then let the chord hold.
 * A note of a chord whose members have all sounded is accounted for, so no later chord reaches back to it.
 * A chord missing a member opens only where no chord with all its members heard holds every note it would be heard from,
 * since those notes would only repeat part of that chord (after Schultz et al., 2018, who drop a dyad that a chord beside it contains).
 * Where a chord's span ends, every note struck there can open chords, even one already open over a longer span with another member in the bass,
 * so that I–V–I⁶ is heard as three chords as well as one tonic decorated by the notes of V.
 * This holds too where a span's end is moved back, once a decoration in it turns out to be none.
 */

import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import {
  isAbsorbedBy,
  repeatsPartOf,
} from "#state/harmonicAnalysis/engine/chordAbsorption.ts";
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
import { keysHeard } from "#state/harmonicAnalysis/engine/keyLayer.ts";
import { notesOfBeat } from "#state/harmonicAnalysis/engine/notesOfBeat.ts";
import { isPossibleOrnament } from "#state/harmonicAnalysis/engine/possibleOrnament.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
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
  wordsWithArticle,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isInScale, type Key } from "#state/harmonicAnalysis/patterns/key.ts";

/**
 * The chords that open at the latest event, each as judged through the notes of its span so far,
 * and the chords that open where a span's end was placed or moved back at this event.
 */
export function openedChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
  keyHeard?: string,
): readonly Judgement[] {
  const likeliest = hypotheses.get(keyHeard ?? "");
  const chords = ofKinds(hypotheses, ["Chord"]).filter(
    (each) => each.kind === "Chord",
  );
  const boundaries = boundariesPlaced(chords, before, heard.eventIndex);
  const context: Context = {
    chords,
    basses: bassChoicesFinder(heard, hypotheses, isBassLikelyAt),
    keys: keysHeard(heard, hypotheses),
    likeliestKey: likeliest?.kind === "Key" ? likeliest.key : undefined,
  };
  const found = new Map<string, Judgement>();
  const opened = [
    ...respelledByThird(heard, context),
    ...openedAtLatest(heard, context, boundaries.has(heard.eventIndex)),
    ...[...boundaries]
      .filter((boundary) => boundary < heard.eventIndex)
      .flatMap((boundary) => openedAtBoundary(heard, context, boundary)),
    ...seventhsAdded(heard, context),
  ];
  for (const judged of opened)
    if (!hypotheses.has(judged.hypothesis.id))
      found.set(judged.hypothesis.id, judged);
  const others = [
    ...chords,
    ...[...found.values()].map((each) => each.hypothesis),
  ];
  // A chord that opens over a longer span says all that the same chord opening later within it would.
  const isOpenedEarlier = (hypothesis: ChordHypothesis) =>
    [...found.values()].some(
      ({ hypothesis: other }) =>
        other.start < hypothesis.start &&
        other.bassMember === hypothesis.bassMember &&
        chordId(other.chord) === chordId(hypothesis.chord),
    );
  return [...found.values()].filter(
    ({ hypothesis }) =>
      !isOpenedEarlier(hypothesis) &&
      !others.some(
        (other) =>
          repeatsPartOf(heard, hypothesis, other) ||
          isAbsorbedBy(heard, hypothesis, other),
      ),
  );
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

/**
 * The dominant seventh chords heard where a major triad's seventh is struck without its root while the root is still heard as the bass,
 * each from where the triad began. The seventh of V⁷ is often reached by a passing, neighbouring or other figure (Kostka, Payne & Almén, p. 236),
 * and the notes an accompaniment figure plays above its bass fill in the chord (p. 115).
 * Where the root is struck again with the seventh, the seventh chord opens there by the other rules.
 */
function seventhsAdded(heard: Heard, context: Context): readonly Judgement[] {
  return context.chords
    .filter((triad) => isTakingSeventh(heard, context, triad))
    .flatMap((triad) => withSeventhAdded(heard, context, triad));
}

/** Whether the major triad lasts from before the latest event to it, and the latest event strikes its seventh without its root, over its root in the bass. */
function isTakingSeventh(
  heard: Heard,
  context: Context,
  triad: ChordHypothesis,
): boolean {
  const latest = heard.eventIndex;
  const [root = -1] = pitchClassesOf(triad.chord);
  const struck = struckAt(heard, latest).map((note) => note.pitchClass);
  return (
    triad.chord.quality === "Major" &&
    triad.start < latest &&
    (triad.status === "Open" ||
      (triad.status === "Ended" && triad.end === latest)) &&
    struck.includes((root + 10) % 12) &&
    !struck.includes(root) &&
    context.basses(latest).some(({ note }) => note?.pitchClass === root)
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
  const candidate = { chord, notes, isThirdless: lacksThird(chord, notes) };
  return heldFrom(heard, candidate, triad.start, context.basses);
}

/**
 * The triads that take the place of a triad heard without its third, once the third heard is the other one:
 * a triad opened from its root and fifth took its quality from the key, so when a note a third above its root shows the other quality
 * and ends it, the triad of that quality is heard from where it began.
 */
function respelledByThird(
  heard: Heard,
  { chords, basses }: Context,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const struck = struckAt(heard, latest);
  return chords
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
              { chord, notes: [...notes, third], isThirdless: false },
              ended.start,
              basses,
            ),
          ),
      );
    });
}

/**
 * The chords that open at the latest event, from the closest group of notes at hand to the widest, looking no further than the first group that opens a chord.
 * The first group is the notes of the beat, which a chord is heard from as a whole. It begins where the beat begins,
 * or where the beat's lowest note is struck if that comes later, since the bass of a broken figure is chosen by its metric placement and register
 * (Kostka, Payne & Almén, p. 134). Next come the notes just before the struck notes in their lines, and then, while no chord is open,
 * every note since the last chord ended, from the first of them that the chord holds.
 * A note that a step soon follows in its line does not count toward any group, though the chord it sounds in may still take it as a member.
 * A chord that cannot begin where its group does begins at the latest event.
 */
function openedAtLatest(
  heard: Heard,
  context: Context,
  isAtBoundary: boolean,
): readonly Judgement[] {
  const latest = heard.eventIndex;
  const counts = (note: ObservedNote) => !isPossibleOrnament(heard, note);
  const beat = notesOfBeat(heard);
  const first = Math.max(
    beat.start,
    lowestOf(beat.notes)?.eventIndex ?? latest,
  );
  const struck = struckAt(heard, latest);
  const lined = struck.flatMap((note) => previousInLine(heard, note) ?? []);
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
  const groupOf = (notes: readonly ObservedNote[]): Group => ({
    notesFrom: (start) => notes.filter((note) => isHeardFrom(note, start)),
    startsOf: (chord) => [
      Math.min(
        first,
        ...membersAmong(chord, notes)
          .filter((note) => note.eventIndex < beat.start && !isClaimed(note))
          .map((note) => note.eventIndex),
      ),
      first,
      latest,
    ],
  });
  const withLined = [...new Set([...beat.notes, ...lined])];
  const groups = [
    beat.notes,
    withLined,
    ...(since === undefined
      ? []
      : [[...new Set([...withLined, ...unexplained])]]),
  ].map((notes) => groupOf(notes.filter(counts)));
  const boundary = isAtBoundary ? latest : undefined;
  for (const group of groups) {
    const found = struck.flatMap((trigger) =>
      chordsFrom(heard, trigger, group, context, boundary),
    );
    if (found.length > 0) return found;
  }
  return [];
}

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
  const { chords } = context;
  const bass = boundary === undefined ? undefined : bassAt(heard, boundary);
  const live = chords.filter(isLive);
  const open = chords.filter((each) => each.status === "Open");
  const hasRivalSince = (instance: ChordHypothesis) =>
    live.some(
      (other) =>
        other.start > instance.start &&
        chordId(other.chord) !== chordId(instance.chord),
    );
  const isOpen = (chord: Chord) =>
    open.some(
      (each) =>
        chordId(each.chord) === chordId(chord) &&
        isOverObservedBass(heard, each) &&
        !hasRivalSince(each) &&
        (bass === undefined ||
          memberIndexOf(chord, bass.pitchClass) === each.bassMember),
    );
  return chordsContaining(trigger.spelling).flatMap((chord) => {
    if (isOpen(chord)) return [];
    for (const start of new Set(startsOf(chord))) {
      const heardFrom = [...new Set([trigger, ...notesFrom(start)])];
      const notes = membersAmong(chord, heardFrom);
      if (
        isMisspelled(chord, heardFrom, notes) ||
        isHeldOutside(heard, chord, heardFrom, start)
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

/** The chord opened from the given event, if its notes there are enough to tell it and every condition on its opening holds. */
function openedFrom(
  heard: Heard,
  { chord, notes }: Omit<Candidate, "isThirdless">,
  start: number,
  { basses, keys, likeliestKey }: Context,
  boundary: number | undefined,
): readonly Judgement[] {
  if (!isEnough(chord, notes)) return [];
  const isThirdless = lacksThird(chord, notes);
  if (isThirdless && !isMemberInAScale(chord, THIRD, keys)) return [];
  if (
    lacksFifthOfMinor(chord, notes) &&
    !isMemberInAScale(chord, FIFTH, likeliestKey ? [likeliestKey] : keys)
  )
    return [];
  const sounding = soundingAt(heard, boundary ?? heard.eventIndex);
  if (isThirdless && membersAmong(chord, sounding).length < sounding.length)
    return [];
  if (!hasSeventhWithin(heard, chord, notes, start)) return [];
  return judgedOver(heard, { chord, notes, isThirdless }, start, basses);
}

/**
 * Whether a chord with a seventh has it sounding within its span from the given event, rather than only in the note before in a line.
 * A seventh is a dissonance of its own chord, which resolves as the chord gives way (Kostka, Payne & Almén, p. 237),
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

/**
 * Whether the notes are the root and third of a minor triad without its fifth. A root with a minor third above it
 * belongs to a minor triad or to a diminished one, and only the fifth, or the key's scale in its place, tells which.
 */
function lacksFifthOfMinor(
  chord: Chord,
  notes: readonly ObservedNote[],
): boolean {
  const fifth = pitchClassesOf(chord)[FIFTH];
  return (
    chord.quality === "Minor" &&
    !notes.some((note) => note.pitchClass === fifth)
  );
}

const THIRD = 1;
const FIFTH = 2;

/** Whether the chord's member, counted from the root as 0, belongs to the scale of one of the keys. */
function isMemberInAScale(
  chord: Chord,
  member: number,
  keys: readonly Key[],
): boolean {
  const pitchClass = pitchClassesOf(chord)[member];
  return (
    pitchClass !== undefined && keys.some((key) => isInScale(key, pitchClass))
  );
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

/** What chords open among: the chords so far, the readings of the bass at each event, and the keys being heard. */
type Context = Readonly<{
  chords: readonly ChordHypothesis[];
  basses: BassChoices;
  keys: readonly Key[];
  /** The key on the best path of keys at the event before, if there is one. */
  likeliestKey: Key | undefined;
}>;

/** A chord about to open: the notes it is heard from, and whether they leave out its third. */
type Candidate = Readonly<{
  chord: Chord;
  notes: readonly ObservedNote[];
  isThirdless: boolean;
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
 * Whether a note held into the chord's start from before it lies outside the chord, though it has not shown itself to be an ornament.
 * Notes struck within the span are judged as members or decorations as they come; a note held into it is not, so it must be a member.
 * The bass is left to the rule on basses, since chords are heard over a pedal point outside them (Kostka, Payne & Almén, p. 210).
 */
function isHeldOutside(
  heard: Heard,
  chord: Chord,
  notes: readonly ObservedNote[],
  start: number,
): boolean {
  const onset = heard.events[start]?.onset ?? heard.time;
  const pitchClasses = pitchClassesOf(chord);
  const bass = bassAt(heard, start);
  return notes.some(
    (note) =>
      note !== bass &&
      note.eventIndex < start &&
      note.end > onset + TOLERANCE &&
      !pitchClasses.includes(note.pitchClass),
  );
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
 * A chord heard without its third begins only over its root.
 */
function heldFrom(
  heard: Heard,
  candidate: Candidate,
  start: number,
  basses: BassChoices,
): readonly Judgement[] {
  for (const from of new Set([start, heard.eventIndex])) {
    const found = judgedOver(heard, candidate, from, basses);
    if (found.length > 0) return found;
  }
  return [];
}

/** The chord judged through every event from the given one to the latest, over each reading of the bass there, where it is still open. */
function judgedOver(
  heard: Heard,
  { chord, notes, isThirdless }: Candidate,
  from: number,
  basses: BassChoices,
): readonly Judgement[] {
  const root = pitchClassesOf(chord)[0];
  const lowestHeard = Math.min(...notes.map((note) => note.midi));
  const isOverRoot = (bass: ObservedNote | undefined) =>
    (bass ?? notes.find((note) => note.midi === lowestHeard))?.pitchClass ===
    root;
  return basses(from)
    .filter(
      ({ note }) =>
        hasMemberInBass(chord, note, from) &&
        (!isThirdless || isOverRoot(note)),
    )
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
}

/** The chord judged through every event from the given one to the latest. */
function judgedFrom(
  heard: Heard,
  hypothesis: ChordHypothesis,
  from: number,
): Judgement {
  let judged: Judgement = { hypothesis, tolerated: [], resolved: [] };
  const tolerated = [];
  const resolved = [];
  for (let event = from; event <= heard.eventIndex; event++) {
    judged = judgeEvent(heard, judged.hypothesis, event);
    tolerated.push(...judged.tolerated);
    resolved.push(...judged.resolved);
  }
  return { hypothesis: judged.hypothesis, tolerated, resolved };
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
    claim: `The notes here form ${wordsWithArticle(chord)}${inversion}.`,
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
