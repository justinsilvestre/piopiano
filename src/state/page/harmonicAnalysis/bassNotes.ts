/** Which notes heard are the bass, as the way of hearing the passage that is followed hears it, for coloring them on the score. */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { beliefsOver, heardUntil } from "#state/harmonicAnalysis/belief.ts";
import {
  analysisOf,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";
import { notesAboveBassAt } from "#state/page/harmonicAnalysis/notesAboveBass.ts";
import {
  type Stretch,
  stretchInView,
} from "#state/page/harmonicAnalysis/stretch.ts";

/** A note on the score, by the event it begins at and its key. */
export type ScoreNote = Readonly<{ eventIndex: number; midi: number }>;

/** The notes heard up to the cursor that are the bass, as the way of hearing the passage that is followed hears it. */
export function bassNotesShown(model: Model): readonly ScoreNote[] {
  const analysis = analysisOf(model);
  const interpretation = interpretationFollowed(
    analysis,
    model.eventIndex,
    model.chosenId,
  );
  return interpretation === undefined
    ? []
    : bassNotesAt(
        analysis,
        model.eventIndex,
        interpretation.memberIds,
        stretchInView(model),
      );
}

/**
 * The notes heard by the event, within the stretch where one is given, that the interpretation with the given members takes as the bass.
 * A note that one of its chords hears above its real bass is left out: it only fills in the chord (Kostka, Payne & Almén, p. 115).
 */
export function bassNotesAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
  stretch?: Stretch,
): readonly ScoreNote[] {
  const until = Math.min(
    heardUntil(analysis, eventIndex),
    stretch?.end ?? Number.POSITIVE_INFINITY,
  );
  const from = stretch?.start ?? Number.NEGATIVE_INFINITY;
  const above = notesAboveBassAt(analysis, eventIndex, memberIds);
  const inBass = new Set(
    beliefsOver(analysis, eventIndex, stretch).flatMap(({ hypothesis }) =>
      memberIds.has(hypothesis.id) && isBassReading(hypothesis)
        ? (hypothesis.noteIds ?? [])
        : [],
    ),
  );
  return (analysis.notes ?? []).flatMap((note) =>
    !inBass.has(note.id) ||
    above.has(note.id) ||
    note.onset >= until ||
    note.onset < from
      ? []
      : [{ eventIndex: note.eventIndex, midi: note.midi }],
  );
}

/** Whether the hypothesis is a reading of the bass. */
export function isBassReading(hypothesis: Hypothesis): boolean {
  return hypothesis.layer === "Voice" && hypothesis.pattern?.id === "bass";
}
