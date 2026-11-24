import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { innerNoteIdsOf } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { engineHypothesisAt } from "#state/harmonicAnalysis/groundGroups.ts";

/**
 * The notes that lie above the real bass of their chord, by id, as the chords with the given ids hear them after the event.
 * Such a note is the lowest sounding, but it only fills in the chord over its real bass (Kostka, Payne & Almén, p. 115).
 * An analysis the engine did not work out has none.
 */
export function notesAboveBassAt(
  analysis: Analysis,
  eventIndex: number,
  chordIds: Iterable<string>,
): ReadonlySet<number> {
  return innerNoteIdsOf(
    [...chordIds].flatMap((id) => {
      const chord = engineHypothesisAt(analysis, eventIndex, id);
      return chord?.kind === "Chord" ? [chord] : [];
    }),
  );
}
