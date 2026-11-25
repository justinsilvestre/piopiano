/**
 * Which of V and vii° to hear where a diminished triad's notes also make a dominant whose root is heard, by what the triad stands between.
 * vii° and V share the dominant function, and moving from one to the other is no progression. The commonest use of vii° is in first inversion,
 * prolonging the tonic between two positions of it; vii°⁶ also harmonizes 6̂–7̂–1̂ in the soprano. Elsewhere vii° stands in for V, the stronger sound
 * (Kostka, Payne & Almén, pp. 102–103). An applied leading-tone chord resolves as vii° does, to the triad it is applied to (p. 276).
 * So a leading-tone triad with its dominant's root sounding in its span pays on each side where it does not meet that context:
 * after a chord that is not its goal triad, unless the top voice rises by step into its root, and before a chord that is not its goal triad.
 * The side after it is priced only once the next chord is heard, so that reading is reordered in hindsight.
 * The source speaks of first inversion and of two positions of the tonic; which member is in the bass is the joint path's to say,
 * so the triad is read between its goal triads in any position.
 */
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  lastEventHeard,
  soundingAt,
  topAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { changeCostAt } from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";

/** The dominant's root lies a major third below the leading tone, eight semitones above it in pitch classes. */
const DOMINANT_ROOT = 8;
const GOAL = 1;
const GOAL_QUALITIES: readonly string[] = ["Major", "Minor"];
/** 6̂ lies a whole step below 7̂, or a half step in minor where it is not raised. */
const STEPS_UP_INTO_ROOT = [1, 2];

/**
 * What a path pays, on taking a chord up straight after the chord hypothesis with the given id, for a leading-tone triad heard out of its context.
 * Each side out of context costs as much as one more change of chord where the triad begins, as a standing doubt does (`hypothesisCosts.ts`).
 * That price is a choice, not from the source.
 */
export function leadingToneCostsAmong(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (chord: ChordHypothesis) => (previousId: string) => number {
  const known = new Map<string, boolean>();
  const isDoubled = (chord: ChordHypothesis) => {
    const found = known.get(chord.id) ?? hasDominantRootHeard(heard, chord);
    known.set(chord.id, found);
    return found;
  };
  return (chord) => (previousId) => {
    const previous = hypotheses.get(previousId);
    if (previous?.kind !== "Chord") return 0;
    const isEnteredOutOfContext =
      isDoubled(chord) &&
      !isGoalTriadOf(chord.chord, previous.chord) &&
      !risesIntoRoot(heard, chord);
    const isLeftOutOfContext =
      isDoubled(previous) && !isGoalTriadOf(previous.chord, chord.chord);
    return (
      (isEnteredOutOfContext ? changeCostAt(heard, chord.start) : 0) +
      (isLeftOutOfContext ? changeCostAt(heard, previous.start) : 0)
    );
  };
}

/** Whether the chord is a diminished triad with the root of the dominant it shares its notes with sounding somewhere in its span. */
function hasDominantRootHeard(heard: Heard, chord: ChordHypothesis): boolean {
  if (chord.chord.quality !== "Diminished") return false;
  const root = (pitchClassOf(chord.chord.root) + DOMINANT_ROOT) % 12;
  const last = Math.min(
    (chord.end ?? Number.POSITIVE_INFINITY) - 1,
    lastEventHeard(heard),
  );
  for (let event = chord.start; event <= last; event++)
    if (soundingAt(heard, event).some((note) => note.pitchClass === root))
      return true;
  return false;
}

/** Whether the other chord is a major or minor triad on the root a leading-tone triad resolves to. */
function isGoalTriadOf(leadingTone: Chord, other: Chord): boolean {
  return (
    GOAL_QUALITIES.includes(other.quality) &&
    pitchClassOf(other.root) === (pitchClassOf(leadingTone.root) + GOAL) % 12
  );
}

/** Whether the top voice rises by step into the chord's root as the chord begins, as 6̂ rises to 7̂. */
function risesIntoRoot(heard: Heard, chord: ChordHypothesis): boolean {
  const here = topAt(heard, chord.start);
  const before = topAt(heard, chord.start - 1);
  if (here === undefined || before === undefined) return false;
  return (
    here.pitchClass === pitchClassOf(chord.chord.root) &&
    here.midi > before.midi &&
    STEPS_UP_INTO_ROOT.includes(here.midi - before.midi)
  );
}
