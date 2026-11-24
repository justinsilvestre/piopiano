/**
 * The instability of one event under a way of hearing: how far it is from rest, in Lerdahl & Krumhansl's three bands (2007, pp. 334–335).
 * The key is measured against the home key, the chord against what governs it in the reading, and the notes against the chord.
 * Each band lists what it counts, every item naming the reading it comes from, and is absent where there is nothing to measure from.
 */

import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { covers } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { sixFourReadingIds } from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import {
  type Heard,
  noteOf,
  soundingAt,
  topAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { transposed } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  segmentAt,
  takes,
  takesAt,
  type WayOfHearing,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import { memberIndexOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { measuredAs } from "#state/harmonicAnalysis/patterns/distanceFromTonic.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import { appliedTarget } from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  type ChordInKey,
  chordDistance,
  isAtScaleLevel,
  surfaceAmounts,
  tonicTriadOf,
} from "#state/harmonicAnalysis/patterns/stability.ts";

/** What one item adds, and the id of the hypothesis it comes from. */
type Amount = Readonly<{ amount: number; readingId: string }>;

export type KeyItem = Amount & Readonly<{ kind: "KeyAwayFromHome" }>;

/**
 * A chord away from the tonic of its key, a leading-tone chord being measured as the dominant (see `distanceFromTonic.ts`);
 * an applied chord away from the chord it is applied to, and that chord away from the tonic;
 * or an embellishing chord away from the chord it embellishes, and that chord away from the tonic.
 */
export type ChordItem = Amount &
  Readonly<{
    kind:
      | "ChordAwayFromTonic"
      | "ChordAwayFromTarget"
      | "TargetAwayFromTonic"
      | "ChordAwayFromEmbellished"
      | "EmbellishedAwayFromTonic";
  }>;

/** A note outside the chord, in the key's scale or not; the chord's third or fifth in the top voice or the bass; or the chord's seventh. */
export type NoteItem = Amount &
  Readonly<{
    kind:
      | "NoteOutsideChord"
      | "NoteOutsideScale"
      | "TopVoiceOnThirdOrFifth"
      | "BassOnThirdOrFifth"
      | "Seventh";
    noteId: number;
  }>;

export type Band<Item> = Readonly<{ items: readonly Item[]; sum: number }>;

export type Instability = Readonly<{
  key: Band<KeyItem> | undefined;
  chord: Band<ChordItem> | undefined;
  notes: Band<NoteItem> | undefined;
  /** The sum of the bands, absent where no key is heard. */
  total: number | undefined;
}>;

type Hypotheses = ReadonlyMap<string, Hypothesis>;

/** What the notes at the event are measured against, and the reading that says so. */
type Governing = Readonly<{
  items: readonly ChordItem[];
  reference: ChordInKey;
  readingId: string;
}>;

const THIRD = 1;
const FIFTH = 2;
const SEVENTH = 3;

export function instabilityAt(
  heard: Heard,
  hypotheses: Hypotheses,
  way: WayOfHearing,
  event: number,
): Instability {
  const key = takenAt(way, hypotheses, "Key", event);
  const chord = takenAt(way, hypotheses, "Chord", event);
  const keyBand = key && keyBandOf(hypotheses, way, key);
  const governing =
    key && chord && governingOf(hypotheses, way, event, { key, chord });
  const notes =
    governing && notesBandOf(heard, hypotheses, way, { event, governing });
  const chordBand = governing && bandOf(governing.items);
  return {
    key: keyBand,
    chord: chordBand,
    notes,
    total: keyBand && keyBand.sum + (chordBand?.sum ?? 0) + (notes?.sum ?? 0),
  };
}

function keyBandOf(
  hypotheses: Hypotheses,
  way: WayOfHearing,
  key: KeyHypothesis,
): Band<KeyItem> | undefined {
  const home = hypotheses.get(way.Key?.[0]?.id ?? "");
  if (home?.kind !== "Key") return undefined;
  const amount = chordDistance(tonicTriadOf(home.key), tonicTriadOf(key.key));
  return bandOf([{ kind: "KeyAwayFromHome", amount, readingId: key.id }]);
}

function governingOf(
  hypotheses: Hypotheses,
  way: WayOfHearing,
  event: number,
  taken: Readonly<{ key: KeyHypothesis; chord: ChordHypothesis }>,
): Governing {
  const { key } = taken.key;
  const chord = { chord: taken.chord.chord, key };
  const embellishing = embellishingAt(hypotheses, way, event, taken);
  if (embellishing?.role === "Cadential")
    return asCadentialSixFour(embellishing, key);
  if (embellishing !== undefined)
    return asEmbellishing(hypotheses, embellishing, chord);
  const numeral = numeralAt(hypotheses, way, event, taken.chord);
  const target =
    numeral?.numeral.kind === "Applied"
      ? appliedTarget(chord.chord, key)
      : undefined;
  if (numeral !== undefined && target !== undefined)
    return asApplied(numeral, chord, { chord: target, key });
  const readingId = numeral?.id ?? taken.chord.id;
  return {
    items: [
      {
        kind: "ChordAwayFromTonic",
        amount: chordDistance(tonicTriadOf(key), {
          chord: measuredAs(chord.chord, key),
          key,
        }),
        readingId,
      },
    ],
    reference: chord,
    readingId: taken.chord.id,
  };
}

/**
 * A cadential six-four is heard as the dominant it embellishes, with its sixth and fourth above the bass as accented embellishing tones
 * (Burstein, p. 224; Kostka, Payne & Almén, pp. 135–137), so its notes are measured against that dominant.
 */
function asCadentialSixFour(
  sixFour: EmbellishingChordHypothesis,
  key: Key,
): Governing {
  const dominant = {
    chord: { root: transposed(key.tonic, 4, 7), quality: "Major" },
    key,
  } as const;
  return {
    items: [
      {
        kind: "EmbellishedAwayFromTonic",
        amount: chordDistance(tonicTriadOf(key), dominant),
        readingId: sixFour.id,
      },
    ],
    reference: dominant,
    readingId: sixFour.id,
  };
}

/**
 * A passing, neighbor, or pedal chord is measured against the chord it embellishes. Where the chords on each side differ, it is taken to
 * embellish the nearer, by Lerdahl's principle of the shortest path (Lerdahl & Krumhansl 2007, pp. 332–333).
 */
function asEmbellishing(
  hypotheses: Hypotheses,
  embellishing: EmbellishingChordHypothesis,
  chord: ChordInKey,
): Governing {
  const [before, , after] = embellishing.restsOn.map((id) =>
    chordOfReading(hypotheses, id),
  );
  const [nearest] = [before, after]
    .flatMap((each) =>
      each === undefined ? [] : [{ chord: each.chord, key: chord.key }],
    )
    .map((each) => ({ each, distance: chordDistance(each, chord) }))
    .sort((first, second) => first.distance - second.distance);
  const embellished = nearest?.each ?? tonicTriadOf(chord.key);
  return {
    items: [
      {
        kind: "ChordAwayFromEmbellished",
        amount: chordDistance(embellished, chord),
        readingId: embellishing.id,
      },
      {
        kind: "EmbellishedAwayFromTonic",
        amount: chordDistance(tonicTriadOf(chord.key), embellished),
        readingId: embellishing.id,
      },
    ],
    reference: chord,
    readingId: chordOfReading(hypotheses, embellishing.restsOn[1])?.id ?? "",
  };
}

/** An applied chord is measured in the key of the chord it is applied to, as a local tonic, and that chord against the key's tonic. */
function asApplied(
  numeral: NumeralHypothesis,
  chord: ChordInKey,
  target: ChordInKey,
): Governing {
  const local = {
    tonic: target.chord.root,
    mode: target.chord.quality === "Major" ? "Major" : "Minor",
  } as const;
  return {
    items: [
      {
        kind: "ChordAwayFromTarget",
        amount: chordDistance(tonicTriadOf(local), {
          chord: measuredAs(chord.chord, local),
          key: local,
        }),
        readingId: numeral.id,
      },
      {
        kind: "TargetAwayFromTonic",
        amount: chordDistance(tonicTriadOf(chord.key), target),
        readingId: numeral.id,
      },
    ],
    reference: chord,
    readingId: numeral.chordId,
  };
}

/** Lerdahl & Krumhansl's surface tension rule (2007, Figure 9, p. 334) over the notes sounding at the event. */
function notesBandOf(
  heard: Heard,
  hypotheses: Hypotheses,
  way: WayOfHearing,
  at: Readonly<{ event: number; governing: Governing }>,
): Band<NoteItem> {
  const { reference, readingId } = at.governing;
  const memberOf = (note: ObservedNote) =>
    memberIndexOf(reference.chord, note.pitchClass);
  const item = (kind: NoteItem["kind"], note: ObservedNote): NoteItem => ({
    kind,
    amount: surfaceAmounts[NOTE_AMOUNTS[kind]],
    readingId,
    noteId: note.id,
  });
  const isThirdOrFifth = (note: ObservedNote | undefined) =>
    note !== undefined && [THIRD, FIFTH].includes(memberOf(note) ?? -1);
  const top = topAt(heard, at.event);
  const bass = bassNoteAt(heard, hypotheses, way, at.event);
  const byPitchClass = new Map<number, ObservedNote>();
  for (const note of soundingAt(heard, at.event))
    if (!byPitchClass.has(note.pitchClass))
      byPitchClass.set(note.pitchClass, note);
  const notes = [...byPitchClass.values()];
  return bandOf([
    ...(top !== undefined && isThirdOrFifth(top)
      ? [item("TopVoiceOnThirdOrFifth", top)]
      : []),
    ...(bass !== undefined && isThirdOrFifth(bass)
      ? [item("BassOnThirdOrFifth", bass)]
      : []),
    ...notes.flatMap((note) =>
      memberOf(note) === SEVENTH ? [item("Seventh", note)] : [],
    ),
    ...notes.flatMap((note) => {
      const member = memberOf(note);
      if (member !== undefined && member <= SEVENTH) return [];
      return isAtScaleLevel(reference, note.pitchClass)
        ? [item("NoteOutsideChord", note)]
        : [item("NoteOutsideScale", note)];
    }),
  ]);
}

const NOTE_AMOUNTS = {
  NoteOutsideChord: "noteOutsideChord",
  NoteOutsideScale: "noteOutsideScale",
  TopVoiceOnThirdOrFifth: "topVoiceOnThirdOrFifth",
  BassOnThirdOrFifth: "bassOnThirdOrFifth",
  Seventh: "seventh",
} as const satisfies Record<NoteItem["kind"], keyof typeof surfaceAmounts>;

function bandOf<Item extends Amount>(items: readonly Item[]): Band<Item> {
  const kept = items.filter((each) => each.amount !== 0);
  return { items: kept, sum: kept.reduce((sum, each) => sum + each.amount, 0) };
}

function takenAt<K extends RankedKind>(
  way: WayOfHearing,
  hypotheses: Hypotheses,
  kind: K,
  event: number,
): Extract<Hypothesis, { kind: K }> | undefined {
  const found = hypotheses.get(segmentAt(way, kind, event)?.id ?? "");
  return found?.kind === kind
    ? (found as Extract<Hypothesis, { kind: K }>)
    : undefined;
}

function bassNoteAt(
  heard: Heard,
  hypotheses: Hypotheses,
  way: WayOfHearing,
  event: number,
): ObservedNote | undefined {
  const bass = takenAt(way, hypotheses, "Bass", event);
  return bass && noteOf(heard, bass.noteId);
}

/** The Roman numeral the way of hearing takes for the chord at the event, in the key it takes there. */
function numeralAt(
  hypotheses: Hypotheses,
  way: WayOfHearing,
  event: number,
  chord: ChordHypothesis,
): NumeralHypothesis | undefined {
  for (const each of hypotheses.values())
    if (
      each.kind === "Numeral" &&
      each.chordId === chord.id &&
      takesAt(way, hypotheses, each.id, event)
    )
      return each;
  return undefined;
}

/** The embellishing chord the way of hearing takes at the event whose embellishing chord is the one taken there, in the key taken there. */
function embellishingAt(
  hypotheses: Hypotheses,
  way: WayOfHearing,
  event: number,
  taken: Readonly<{ key: KeyHypothesis; chord: ChordHypothesis }>,
): EmbellishingChordHypothesis | undefined {
  for (const each of hypotheses.values())
    if (
      each.kind === "EmbellishingChord" &&
      ROLES_MEASURED.includes(each.role) &&
      covers(each, event) &&
      middlesOf(hypotheses, each).some(
        (id) => chordOfReading(hypotheses, id)?.id === taken.chord.id,
      ) &&
      (each.key === undefined || keyId(each.key) === keyId(taken.key.key)) &&
      takes(way, hypotheses, each.id)
    )
      return each;
  return undefined;
}

const ROLES_MEASURED: readonly EmbellishingChordHypothesis["role"][] = [
  "Passing",
  "Neighbor",
  "Pedal",
  "Cadential",
];

/** The ids of the readings of the embellishing chord itself: a cadential six-four's readings of its six-four, and the middle ground of a passing or neighbor chord. */
function middlesOf(
  hypotheses: Hypotheses,
  embellishing: EmbellishingChordHypothesis,
): readonly string[] {
  return embellishing.role === "Cadential"
    ? sixFourReadingIds(hypotheses, embellishing)
    : [embellishing.restsOn[1] ?? ""];
}

/** The chord hypothesis a ground names, directly or through its Roman numeral. */
function chordOfReading(
  hypotheses: Hypotheses,
  id: string | undefined,
): ChordHypothesis | undefined {
  const found = hypotheses.get(id ?? "");
  if (found?.kind === "Chord") return found;
  if (found?.kind !== "Numeral") return undefined;
  const chord = hypotheses.get(found.chordId);
  return chord?.kind === "Chord" ? chord : undefined;
}
