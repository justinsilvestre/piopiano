/**
 * Turns the instability of each event under a way of hearing (see `instability.ts`) into the columns of the screen's tension row,
 * each item said in words with the reading it comes from and the source of the rule that counts it.
 */

import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Band,
  type ChordItem,
  type Instability,
  instabilityAt,
  type KeyItem,
  type NoteItem,
} from "#state/harmonicAnalysis/engine/output/instability.ts";
import { readingNameOf } from "#state/harmonicAnalysis/engine/output/readingWords.ts";
import type { WayOfHearing } from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import type {
  TensionBand,
  TensionColumn,
  TensionItem,
} from "#state/harmonicAnalysis/hearing.ts";

type Hypotheses = ReadonlyMap<string, Hypothesis>;

type Item = KeyItem | ChordItem | NoteItem;

/** Finds the tension of an event heard so far, or undefined for one not heard yet. Each column is worked out once, when first asked for. */
export type TensionColumnFinder = (event: number) => TensionColumn | undefined;

/**
 * Finds the tension of each event heard so far, by event.
 * The hypotheses are copied into a plain map once, since working out a column looks through all of them.
 */
export function tensionColumnFinder(
  heard: Heard,
  hypotheses: Hypotheses,
  way: WayOfHearing,
): TensionColumnFinder {
  const copied = new Map(hypotheses);
  const describe = describer(heard, copied, way);
  const found = new Map<number, TensionColumn>();
  return (event) => {
    if (event < 0 || event > heard.eventIndex) return undefined;
    const known = found.get(event);
    if (known !== undefined) return known;
    const column = columnOf(instabilityAt(heard, copied, way, event), describe);
    found.set(event, column);
    return column;
  };
}

function columnOf(
  instability: Instability,
  describe: (item: Item) => TensionItem,
): TensionColumn {
  const bandOf = (band: Band<Item> | undefined): TensionBand | undefined =>
    band && { sum: band.sum, items: band.items.map(describe) };
  return {
    key: bandOf(instability.key),
    chord: bandOf(instability.chord),
    notes: bandOf(instability.notes),
  };
}

const LERDAHL_DISTANCE =
  "Lerdahl & Krumhansl, Modeling Tonal Tension (2007), p. 331";
const LERDAHL_SURFACE =
  "Lerdahl & Krumhansl, Modeling Tonal Tension (2007), p. 334";
const SEVENTH_SOURCE =
  "Farbood, A Parametric, Temporal Model of Musical Tension (2012), p. 423, after Lerdahl's Tonal Pitch Space (2001)";

function describer(
  heard: Heard,
  hypotheses: Hypotheses,
  way: WayOfHearing,
): (item: Item) => TensionItem {
  const home = hypotheses.get(way.Key?.[0]?.id ?? "")?.label ?? "";
  return (item) => {
    const reading = readingNameOf(hypotheses.get(item.readingId));
    const note = "noteId" in item ? noteOf(heard, item.noteId) : undefined;
    const noteName = note === undefined ? "" : nameOf(note.spelling);
    const { text, citation } = wordsOf(item, { reading, home, noteName });
    return {
      amount: item.amount,
      text,
      readingId: item.readingId,
      reading,
      citation,
    };
  };
}

type Names = Readonly<{ reading: string; home: string; noteName: string }>;

function wordsOf(
  item: Item,
  { reading, home, noteName }: Names,
): Readonly<{ text: string; citation: string }> {
  const distance = (text: string) => ({ text, citation: LERDAHL_DISTANCE });
  const surface = (text: string) => ({ text, citation: LERDAHL_SURFACE });
  switch (item.kind) {
    case "KeyAwayFromHome":
      return distance(
        `${reading} is ${item.amount} away from the home key, ${home}.`,
      );
    case "ChordAwayFromTonic":
      return distance(
        `The chord, heard as ${reading}, is ${item.amount} away from the key's tonic chord.`,
      );
    case "ChordAwayFromTarget":
      return distance(
        `The chord, heard as ${reading}, is ${item.amount} away from the chord it leads to.`,
      );
    case "TargetAwayFromTonic":
      return distance(
        `The chord it leads to is ${item.amount} away from the key's tonic chord.`,
      );
    case "ChordAwayFromEmbellished":
      return distance(
        `This chord only decorates a neighboring chord, and is ${item.amount} away from it.`,
      );
    case "EmbellishedAwayFromTonic":
      return distance(
        `The chord it decorates is ${item.amount} away from the key's tonic chord.`,
      );
    case "NoteOutsideChord":
      return surface(
        `The ${noteName} lies outside the chord, though it is in the scale.`,
      );
    case "NoteOutsideScale":
      return surface(
        `The ${noteName} lies outside both the chord and the scale.`,
      );
    case "TopVoiceOnThirdOrFifth":
      return surface(
        `The top note, ${noteName}, belongs to the chord, but as its third or fifth, which is less settled than its root.`,
      );
    case "BassOnThirdOrFifth":
      return surface(
        `The bass, ${noteName}, belongs to the chord, but as its third or fifth, which is less settled than its root.`,
      );
    case "Seventh":
      return {
        text: `The ${noteName} belongs to the chord as its seventh, the least settled of its notes.`,
        citation: SEVENTH_SOURCE,
      };
  }
}
