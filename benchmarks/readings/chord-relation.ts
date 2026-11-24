/**
 * How a chord the engine prefers relates to an expert's chord it parts from, by their notes: the same notes or root,
 * one holding the other, a root a third or a fifth away with notes in common, or nothing in common.
 */
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type {
  ExpertChord,
  TriadQuality,
} from "../references/chord-of-numeral.ts";

/** The relations, in the order they are tried: the first that holds names the pair. */
export const CHORD_RELATIONS = [
  "NoChord",
  "SameNotes",
  "SameRootOtherQuality",
  "SeventhChordHoldingTriad",
  "TriadInsideSeventhChord",
  "ThirdAbove",
  "ThirdBelow",
  "TwoNotesOther",
  "FifthApart",
  "OneNoteOther",
  "NoSharedNote",
] as const;

export type ChordRelation = (typeof CHORD_RELATIONS)[number];

/** Semitones above the root, or above the bass for an augmented sixth chord. */
const INTERVALS: Readonly<Record<TriadQuality, readonly number[]>> = {
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  Diminished: [0, 3, 6],
  Augmented: [0, 4, 8],
  ItalianSixth: [0, 4, 10],
  FrenchSixth: [0, 4, 6, 10],
  GermanSixth: [0, 4, 7, 10],
};
/** The sevenths a seventh chord on each triad can have above its root: minor or major over a major or minor triad, diminished or minor over a diminished one. */
const SEVENTHS: Readonly<Partial<Record<TriadQuality, readonly number[]>>> = {
  Major: [10, 11],
  Minor: [10, 11],
  Diminished: [9, 10],
  Augmented: [10, 11],
};

/** The relation of the heard chord, if any, to the expert's chord, which the expert's label does not name the same. */
export function chordRelationOf(
  expert: ExpertChord | undefined,
  heard: Chord | undefined,
): ChordRelation {
  if (heard === undefined || expert === undefined) return "NoChord";
  const triad = notesAbove(expert.root, INTERVALS[expert.quality]);
  const notes = pitchClassesOf(heard);
  const rootStep =
    (pitchClassOf(heard.root) - pitchClassOf(expert.root) + 12) % 12;
  if (isSameNotes(expert, triad, notes)) return "SameNotes";
  if (rootStep === 0) return "SameRootOtherQuality";
  if (familyOf(heard) !== "Triad" && isWithin(triad, notes))
    return "SeventhChordHoldingTriad";
  if (expert.hasSeventh && isWithin(notes.slice(0, 3), withSevenths(expert)))
    return "TriadInsideSeventhChord";
  return byNotesInCommon(shared(triad, notes), rootStep);
}

function byNotesInCommon(count: number, rootStep: number): ChordRelation {
  if (count >= 2) {
    if (rootStep === 3 || rootStep === 4) return "ThirdAbove";
    if (rootStep === 8 || rootStep === 9) return "ThirdBelow";
    return "TwoNotesOther";
  }
  if (count === 1)
    return rootStep === 5 || rootStep === 7 ? "FifthApart" : "OneNoteOther";
  return "NoSharedNote";
}

/** Whether the heard notes are the expert's: its triad or augmented sixth, with a seventh above its root where it has one. */
function isSameNotes(
  expert: ExpertChord,
  triad: readonly number[],
  notes: readonly number[],
): boolean {
  if (!expert.hasSeventh)
    return notes.length === triad.length && isWithin(notes, triad);
  const extra = notes.filter((each) => !triad.includes(each));
  return (
    notes.length === triad.length + 1 &&
    isWithin(triad, notes) &&
    extra.every((each) => withSevenths(expert).includes(each))
  );
}

const withSevenths = (expert: ExpertChord) => [
  ...notesAbove(expert.root, INTERVALS[expert.quality]),
  ...notesAbove(expert.root, SEVENTHS[expert.quality] ?? []),
];

const notesAbove = (root: ExpertChord["root"], intervals: readonly number[]) =>
  intervals.map((each) => (pitchClassOf(root) + each) % 12);

const isWithin = (some: readonly number[], all: readonly number[]) =>
  some.every((each) => all.includes(each));

const shared = (one: readonly number[], other: readonly number[]) =>
  one.filter((each) => other.includes(each)).length;
