/**
 * The chords row's rival readings of the same notes, each group drawn as one bar that opens to list its readings (see `chordGroups.ts`).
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
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { labelShown } from "#state/harmonicAnalysis/wording.ts";
import {
  barsShownAt,
  type Shown,
} from "#state/page/harmonicAnalysis/barsShown.ts";
import {
  withBeginningsMerged,
  withFollowedGroupsOnOneLine,
} from "#state/page/harmonicAnalysis/beginnings.ts";
import { differenceOf } from "#state/page/harmonicAnalysis/chordDifference.ts";
import {
  chordGroupsOf,
  overlaps,
  type Sonority,
} from "#state/page/harmonicAnalysis/chordGroups.ts";
import { withChordRelationsTakingIn } from "#state/page/harmonicAnalysis/chordRelations.ts";
import { withoutFarChordRepeats } from "#state/page/harmonicAnalysis/chordRepeats.ts";
import { withChordsBehind } from "#state/page/harmonicAnalysis/chordsBehind.ts";
import { withClosedEnds } from "#state/page/harmonicAnalysis/closedGroups.ts";
import {
  laneOf,
  withHeldHarmoniesTakingIn,
} from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { withLines } from "#state/page/harmonicAnalysis/lines.ts";
import { numeralsOfRivalChords } from "#state/page/harmonicAnalysis/rivalNumerals.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";

/** Rival readings of the same notes, from the likeliest down, each with how it differs from the chords heard. */
export type ChordGroup = Readonly<{
  id: string;
  readings: readonly Readonly<{ belief: Belief; difference: string }>[];
}>;

/**
 * The hypotheses with bars at an event (see `barsShownAt`), over the stretch where one is given,
 * with the chords row's rivals of the same notes gathered into groups, a far less likely chord with the name of a likelier one over the same music left out (see `withoutFarChordRepeats`),
 * chords offered behind others drawn beneath them (see `withChordsBehind`),
 * held harmonies drawn as brackets under the numerals they take in (see `withHeldHarmoniesTakingIn`), relations between the chords heard as brackets under those chords (see `withChordRelationsTakingIn`),
 * and the groups and phrases that differ only in where they begin drawn as one bar each (see `withGroupsAndPhrasesJoined`).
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
  return {
    ...grouped,
    shown: withGroupsAndPhrasesJoined(
      analysis,
      eventIndex,
      chosenId,
      withHeldHarmoniesTakingIn(
        analysis,
        eventIndex,
        memberIds,
        withChordRelationsTakingIn(
          analysis,
          eventIndex,
          withChordsBehind(
            analysis,
            eventIndex,
            withRivalNumerals(
              analysis,
              eventIndex,
              memberIds,
              withoutFarChordRepeats(
                analysis,
                eventIndex,
                [...shown.filter(isChosen), ...grouped.shown],
                chosenId,
              ),
              grouped.groups,
            ),
            heardUntil(analysis, eventIndex),
          ),
          (id) => memberIds === undefined || isHeard(id),
          chosenId,
        ),
      ),
    ),
  };
}

/** The bars with the numerals of rival chords that have bars of their own added (see `numeralsOfRivalChords`); a group's bar is not a chord's own. */
function withRivalNumerals(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  shown: readonly Shown[],
  groups: ReadonlyMap<string, ChordGroup>,
): readonly Shown[] {
  if (memberIds === undefined) return shown;
  const own = shown.filter((each) => !groups.has(each.belief.hypothesis.id));
  return [
    ...shown,
    ...numeralsOfRivalChords(analysis, eventIndex, memberIds, own),
  ];
}

/**
 * The bars with each group or phrase drawn once whatever its beginning (see `withBeginningsMerged`), each group closed by a cadence drawn up to that cadence (see `withClosedEnds`),
 * the groups of the way of hearing followed on the first line (see `withFollowedGroupsOnOneLine`), and every bar of those rows on the line it is drawn for (see `withLines`).
 */
function withGroupsAndPhrasesJoined(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  shown: readonly Shown[],
): readonly Shown[] {
  const merged = withBeginningsMerged(analysis, eventIndex, shown, chosenId);
  return withLines(
    analysis,
    eventIndex,
    chosenId,
    withFollowedGroupsOnOneLine(
      analysis,
      eventIndex,
      withClosedEnds(analysis, eventIndex, merged),
    ),
  );
}

/**
 * The bars of the chords row with each group of rivals in place of its readings: one bar over the group's stretch, standing for its likeliest reading,
 * and the groups by the id of that reading. The chords heard are those for which `isHeard` holds.
 * A chord offered behind a chord heard is another reading beside that chord, not a rival, so it keeps its own bar,
 * and rivals of the same notes gather around it as around a chord heard. One offered behind a rival is gathered with the rivals,
 * unless it has the name of a chord offered behind a chord heard over the same music, as the same reading reached from a rival.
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
    ({ belief }) => laneOf(belief.hypothesis) === "Harmony",
  );
  const sonorities = new Map(
    chords.map(({ belief }) => [belief, sonorityOf(belief)]),
  );
  const isSingle = (belief: Belief) =>
    (sonorities.get(belief)?.parts.length ?? 0) === 0;
  const isAnchor = (belief: Belief) =>
    isSingle(belief) &&
    (isHeard(belief.hypothesis.id) ||
      isHeard(belief.hypothesis.offeredBehind ?? ""));
  const anchorsOf = (isKept: (belief: Belief) => boolean) =>
    [...sonorities]
      .filter(([belief]) => isAnchor(belief) && isKept(belief))
      .map(([, sonority]) => sonority);
  const anchors = anchorsOf(() => true);
  const heard = anchorsOf((belief) => isHeard(belief.hypothesis.id));
  const offeredAnchors = [...sonorities].filter(
    ([belief]) =>
      isAnchor(belief) && belief.hypothesis.offeredBehind !== undefined,
  );
  const isRepeat = (belief: Belief) => {
    const sonority = sonorities.get(belief);
    return (
      belief.hypothesis.offeredBehind !== undefined &&
      sonority !== undefined &&
      offeredAnchors.some(
        ([anchor, other]) =>
          anchor.hypothesis.label === belief.hypothesis.label &&
          overlaps(other, sonority),
      )
    );
  };
  const repeats = new Set(
    chords
      .map(({ belief }) => belief)
      .filter((each) => !isAnchor(each) && isRepeat(each)),
  );
  const rivals = chords
    .map(({ belief }) => belief)
    .filter((belief) => !isAnchor(belief) && !repeats.has(belief))
    .sort(compareByLikelihood);
  const byId = new Map(rivals.map((belief) => [belief.hypothesis.id, belief]));
  const groups = chordGroupsOf(
    anchors,
    rivals.flatMap((belief) => sonorities.get(belief) ?? []),
  ).map((members) => ({
    id: members[0]?.id ?? "",
    start: Math.min(...members.map((each) => each.start)),
    end: Math.max(...members.map((each) => each.end)),
    readings: members.map((member) => ({
      belief: byId.get(member.id) as Belief,
      difference: differenceOf(
        member,
        heard.some((each) => overlaps(each, member)) ? heard : anchors,
        analysis,
      ),
    })),
  }));
  const grouped = new Set(
    groups.flatMap((group) => group.readings.map(({ belief }) => belief)),
  );
  return {
    shown: [
      ...shown.filter(
        ({ belief }) => !grouped.has(belief) && !repeats.has(belief),
      ),
      ...groups.map((group) => ({
        belief: {
          ...(group.readings[0]?.belief as Belief),
          span: { start: group.start, end: group.end },
        },
        isDerived: false,
        isTaken: false,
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
