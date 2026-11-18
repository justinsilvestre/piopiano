/**
 * The chords row's rival readings of the same notes, each group drawn as one bar that opens to list its readings (see `harmonicAnalysisChordGroups.ts`).
 * The chords heard are those of the way of hearing followed; they keep their own bars, and the groups gather around them.
 */
import type {
  Analysis,
  AnalysisNote,
  Hypothesis,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  compareByLikelihood,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { labelShown } from "#state/harmonicAnalysis/wording.ts";
import {
  barsShownAt,
  type Shown,
} from "#state/page/harmonicAnalysisBarsShown.ts";
import { differenceOf } from "#state/page/harmonicAnalysisChordDifference.ts";
import {
  chordGroupsOf,
  type Sonority,
} from "#state/page/harmonicAnalysisChordGroups.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";

/** Rival readings of the same notes, from the likeliest down, each with how it differs from the chords heard. */
export type ChordGroup = Readonly<{
  id: string;
  readings: readonly Readonly<{ belief: Belief; difference: string }>[];
}>;

/**
 * The hypotheses with bars at an event (see `barsShownAt`), over the stretch where one is given,
 * with the chords row's rivals of the same notes gathered into groups.
 * The chosen reading keeps its own bar, and the chords heard are those of the given way of hearing.
 */
export function barsWithGroupsAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
  stretch?: Stretch,
): Readonly<{
  shown: readonly Shown[];
  groups: ReadonlyMap<string, ChordGroup>;
}> {
  const shown = barsShownAt(analysis, eventIndex, memberIds, chosenId, stretch);
  const isChosen = ({ belief }: Shown) => belief.hypothesis.id === chosenId;
  const isHeard = (id: string) =>
    id === chosenId || (memberIds?.has(id) ?? false);
  const grouped = withChordGroups(
    analysis,
    eventIndex,
    shown.filter((each) => !isChosen(each)),
    isHeard,
  );
  return { ...grouped, shown: [...shown.filter(isChosen), ...grouped.shown] };
}

/**
 * The bars of the chords row with each group of rivals in place of its readings: one bar over the group's stretch, standing for its likeliest reading,
 * and the groups by the id of that reading. The chords heard are those for which `isHeard` holds.
 */
export function withChordGroups(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  isHeard: (id: string) => boolean,
): Readonly<{
  shown: readonly Shown[];
  groups: ReadonlyMap<string, ChordGroup>;
}> {
  const sonorityOf = sonorityFinder(analysis, eventIndex);
  const chords = shown.filter(
    ({ belief }) => belief.hypothesis.layer === "Harmony",
  );
  const sonorities = new Map(
    chords.map(({ belief }) => [belief, sonorityOf(belief)]),
  );
  const isAnchor = (belief: Belief) =>
    isHeard(belief.hypothesis.id) &&
    (sonorities.get(belief)?.parts.length ?? 0) === 0;
  const heard = [...sonorities]
    .filter(([belief]) => isAnchor(belief))
    .map(([, sonority]) => sonority);
  const rivals = chords
    .map(({ belief }) => belief)
    .filter((belief) => !isAnchor(belief))
    .sort(compareByLikelihood);
  const byId = new Map(rivals.map((belief) => [belief.hypothesis.id, belief]));
  const groups = chordGroupsOf(
    heard,
    rivals.flatMap((belief) => sonorities.get(belief) ?? []),
  ).map((members) => ({
    id: members[0]?.id ?? "",
    start: Math.min(...members.map((each) => each.start)),
    end: Math.max(...members.map((each) => each.end)),
    readings: members.map((member) => ({
      belief: byId.get(member.id) as Belief,
      difference: differenceOf(member, heard, analysis),
    })),
  }));
  const grouped = new Set(
    groups.flatMap((group) => group.readings.map(({ belief }) => belief)),
  );
  return {
    shown: [
      ...shown.filter(({ belief }) => !grouped.has(belief)),
      ...groups.map((group) => ({
        belief: {
          ...(group.readings[0]?.belief as Belief),
          span: { start: group.start, end: group.end },
        },
        isDerived: false,
      })),
    ],
    groups: new Map(groups.map(({ id, readings }) => [id, { id, readings }])),
  };
}

/** The sonority of a chord reading, or of a succession of chords, which holds the notes of its chords. */
function sonorityFinder(analysis: Analysis, eventIndex: number) {
  const until = heardUntil(analysis, eventIndex);
  const notes = notesById(analysis);
  const chordOf = (
    hypothesis: Hypothesis,
    span: Readonly<{ start: number; end: number }>,
  ): Sonority => {
    const spelled = (hypothesis.noteIds ?? []).flatMap(
      (id) => notes.get(id) ?? [],
    );
    const pitchNames = new Map(
      spelled.map((note) => [note.midi % 12, nameOf(note.spelling)]),
    );
    return {
      id: hypothesis.id,
      label: labelShown(hypothesis),
      ...span,
      pitchClasses: [...pitchNames.keys()],
      pitchNames,
      parts: [],
    };
  };
  return (belief: Belief): Sonority => {
    const span = spanUntil(belief.span, until);
    const { hypothesis } = belief;
    if (hypothesis.noteIds !== undefined) return chordOf(hypothesis, span);
    const parts = (hypothesis.dependsOn ?? []).flatMap((id) => {
      const part = beliefIn(analysis, id, eventIndex);
      return part?.hypothesis.noteIds === undefined
        ? []
        : [chordOf(part.hypothesis, spanUntil(part.span, until))];
    });
    const pitchNames = new Map(parts.flatMap((part) => [...part.pitchNames]));
    return {
      id: hypothesis.id,
      label: labelShown(hypothesis),
      ...span,
      pitchClasses: [...pitchNames.keys()],
      pitchNames,
      parts,
    };
  };
}

/** By the record the analysis is read from, whose notes are the same however far it has grown, or else by the analysis. */
const notesByAnalysis = new WeakMap<
  object,
  ReadonlyMap<number, AnalysisNote>
>();

function notesById(analysis: Analysis): ReadonlyMap<number, AnalysisNote> {
  const source = analysis.record ?? analysis;
  const known = notesByAnalysis.get(source);
  if (known) return known;
  const notes = new Map((analysis.notes ?? []).map((note) => [note.id, note]));
  notesByAnalysis.set(source, notes);
  return notes;
}
