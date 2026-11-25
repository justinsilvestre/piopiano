/**
 * A chord the ranking sets aside, kept offered behind the chord it prefers where the notes heard hold it as well as they hold the preferred chord,
 * though fewer than two of its members heard belong to both (see `behindSetAside.ts` for those that share two or more):
 * where two or more of its members are heard over the span the two share, at least as many as the preferred chord's,
 * the notes heard tell it from the others on its root, and the bass is one of its members wherever it is one of the preferred chord's.
 * Notes are heard as chord tones of the root that makes them so, the root, fifth and third first (Temperley, *Cognition*, p. 149),
 * so a chord holding as many of the notes heard as the preferred one is as good a reading of them by that rule.
 * In a passage of passing and neighbour chords one may label every chord or only the harmony underneath (Burstein & Straus, p. 331),
 * and a listener hears a chord from some of its notes where the context supports it (Kostka, Payne & Almén, p. 122).
 * The sources give no count of notes: two members heard, and at least as many as the preferred chord's, is a choice of the analysis.
 */

import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { setAsideRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindSetAside.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { isHeardAsWell } from "#state/harmonicAnalysis/engine/layers/chordsBehind/heardAsEither.ts";
import {
  type RivalsOf,
  rivalsFinder,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/setAsideRivals.ts";

/** The rule over the hypotheses as they stand after the chords are ranked at the latest event, settled ones included. */
export function behindSetAsideAsManyNotes(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rivalsOf: RivalsOf = rivalsFinder(hypotheses),
): BehindRule {
  return setAsideRule(hypotheses, rivalsOf, {
    name: "setAsideAsManyNotes",
    isHeard: isHeardAsWell,
    condition:
      "Two or more notes of this chord are heard with the chord preferred, at least as many as of the chord preferred, the notes heard tell this chord from the others on its root, and the bass is one of its notes wherever it is one of the chord preferred.",
  });
}
