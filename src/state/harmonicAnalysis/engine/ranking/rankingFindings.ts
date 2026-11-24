/**
 * Why a key or a chord gained or lost against its rivals at the latest event, as a sentence that names the notes that did it.
 * Keys are weighed only by which notes sound and for how long, so a key loses by a note outside its scale or by its seventh degree left unraised in minor,
 * and gains by a note that belongs to its scale and not to that of the key it competes with.
 * A chord loses by a note outside it. Where none of these is found, the finding says only which way the music just heard told.
 */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
  type KeyHypothesis,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  nameOf,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  isInScale,
  type Key,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";

export const rankedFindings = {
  risen: "The music just heard suits it better than it suits its rivals.",
  fallen: "The music just heard suits its rivals better.",
} as const;

/** The finding behind a ranked hypothesis's gain or loss at the latest event, given the rankings after it. */
export function rankedFinding(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: Readonly<Partial<Record<"Key", Ranking>>>,
  hypothesis: Hypothesis,
  risen: boolean,
): Reason {
  const struck = struckAt(heard, heard.eventIndex);
  const told =
    hypothesis.kind === "Key"
      ? risen
        ? keyGain(heard, hypotheses, rankings.Key, hypothesis, struck)
        : keyLoss(hypothesis, struck)
      : hypothesis.kind === "Chord" && !risen
        ? chordLoss(hypothesis, struck)
        : undefined;
  return {
    condition: told?.sentence ?? rankedFindings[risen ? "risen" : "fallen"],
    isMet: risen,
    isFinding: true,
    noteIds: told?.noteIds ?? struck.map((note) => note.id),
  };
}

type Told = Readonly<{
  sentence: string;
  noteIds: readonly number[];
}>;

function keyLoss(
  key: KeyHypothesis,
  struck: readonly ObservedNote[],
): Told | undefined {
  const outside = struck.filter((note) => !isInScale(key.key, note.pitchClass));
  if (outside.length > 0)
    return {
      sentence: `${listed(outside)} ${outside.length === 1 ? "lies" : "lie"} outside its scale.`,
      noteIds: outside.map((note) => note.id),
    };
  const unraised = struck.filter((note) => isUnraisedSeventh(key.key, note));
  return unraised.length === 0
    ? undefined
    : {
        sentence: `${listed(unraised)} is its seventh degree left unraised, which music in a minor key usually raises.`,
        noteIds: unraised.map((note) => note.id),
      };
}

/** What sets the key apart from the likeliest other key that includes the latest event: a note of this key's scale and not of that one's. */
function keyGain(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  ranking: Ranking | undefined,
  key: KeyHypothesis,
  struck: readonly ObservedNote[],
): Told | undefined {
  const ranked = [
    ...(ranking?.best ?? []),
    ...(ranking?.alternatives ?? []),
  ].flatMap(({ id }) => {
    const other = hypotheses.get(id);
    return other?.kind === "Key" &&
      other.id !== key.id &&
      keyName(other.key) !== keyName(key.key) &&
      covers(other, heard.eventIndex)
      ? [other]
      : [];
  });
  const rival = ranked[0];
  if (rival === undefined) return undefined;
  const own = struck.filter(
    (note) =>
      isInScale(key.key, note.pitchClass) &&
      !isInScale(rival.key, note.pitchClass),
  );
  return own.length === 0
    ? undefined
    : {
        sentence: `${listed(own)} ${own.length === 1 ? "belongs" : "belong"} to its scale and not to that of ${keyName(rival.key)}.`,
        noteIds: own.map((note) => note.id),
      };
}

function chordLoss(
  chord: ChordHypothesis,
  struck: readonly ObservedNote[],
): Told | undefined {
  const members = pitchClassesOf(chord.chord);
  const outside = struck.filter(
    (note) =>
      !members.includes(note.pitchClass) &&
      (chord.end === undefined || note.eventIndex < chord.end),
  );
  return outside.length === 0
    ? undefined
    : {
        sentence: `${listed(outside)} ${outside.length === 1 ? "is" : "are"} no note of it.`,
        noteIds: outside.map((note) => note.id),
      };
}

function isUnraisedSeventh(key: Key, note: ObservedNote): boolean {
  return (
    key.mode === "Minor" &&
    modulo(note.pitchClass - pitchClassOf(key.tonic), 12) === 10
  );
}

/** The notes by name, as "The F♯" or "The E and the F♯". */
function listed(notes: readonly ObservedNote[]): string {
  const names = [...new Set(notes.map((note) => nameOf(note.spelling)))];
  return names
    .map((name, index) => `${index === 0 ? "The" : "the"} ${name}`)
    .join(" and ");
}
