/** Which hypotheses have bars under the score at an event, alongside the way of hearing the passage that is followed. */
import {
  type Analysis,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  type Layer,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  beliefsOver,
  compareByLikelihood,
  standingIn,
} from "#state/harmonicAnalysis/belief.ts";
import {
  cadentialSixFour,
  neighborDominantChord,
  passingDominantChord,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { DroppedKey } from "#state/page/harmonicAnalysisDroppedKeys.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";

/** A hypothesis with a bar. */
export type Shown = Readonly<{
  belief: Belief;
  /** Whether the hypothesis rests on another of its lane, and so lies beneath equally likely hypotheses that stand on their own. */
  isDerived: boolean;
  /** Where the bar is only a trace of a key offered earlier and dropped since, what the trace says. */
  dropped?: DroppedKey;
}>;

/**
 * The hypotheses with bars at an event: those shown there (see `shownAt`) that go with the interpretation given (see `alongsideFilter`),
 * leaving out those a user could not tell from a likelier one, and those that another stands in for.
 * A hypothesis stands in for one it rests on when both lie in the same lane over the same stretch and it is no less likely:
 * it names the same music more exactly, as "Parallel period" does for "Period", or "Sentence" for "Phrase".
 * The chosen hypothesis always has its bar.
 */
export function barsShownAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
  stretch?: Stretch,
): readonly Shown[] {
  const alongside = shownAt(analysis, eventIndex, stretch).filter(
    alongsideFilter(analysis, eventIndex, memberIds, chosenId),
  );
  const isTaken = (belief: Belief) =>
    memberIds?.has(belief.hypothesis.id) ?? true;
  const distinct = withoutLookAlikes(alongside, isTaken, chosenId);
  const groundsOf = (belief: Belief) =>
    groundIdsAt(analysis, eventIndex, belief.hypothesis.id);
  const standsInFor = (specific: Belief, general: Belief) =>
    specific.standing === "Live" &&
    isDrawnAlike(specific, general) &&
    groundsOf(specific).includes(general.hypothesis.id) &&
    specific.likelihood >= general.likelihood - TOLERANCE &&
    (isTaken(specific) || !isTaken(general));
  const generalOf = (specific: Belief) =>
    distinct.find((general) => standsInFor(specific, general));
  const isDerived = (belief: Belief): boolean => {
    const general = generalOf(belief);
    if (general !== undefined) return isDerived(general);
    return (
      (belief.hypothesis.dependence ?? "All") === "All" &&
      groundsOf(belief).some(
        (id) => hypothesisOf(analysis, id)?.layer === belief.hypothesis.layer,
      )
    );
  };
  return distinct
    .filter(
      (general) =>
        general.hypothesis.id === chosenId ||
        !distinct.some((specific) => standsInFor(specific, general)),
    )
    .map((belief) => ({
      belief,
      isDerived: isDerived(belief),
    }));
}

const TOLERANCE = 1e-9;

/** Whether two hypotheses lie in the same lane over the same stretch of the passage. */
function isDrawnAlike(first: Belief, second: Belief): boolean {
  return (
    first !== second &&
    first.hypothesis.layer === second.hypothesis.layer &&
    first.span.start === second.span.start &&
    first.span.end === second.span.end
  );
}

/**
 * The beliefs with one bar for each name: of those with the same name in the same lane over the same stretch,
 * the chosen one, or else one the interpretation takes, or else the one that stands best and is likeliest.
 */
function withoutLookAlikes(
  beliefs: readonly Belief[],
  isTaken: (belief: Belief) => boolean,
  chosenId: string | undefined,
): readonly Belief[] {
  const isAhead = (first: Belief, second: Belief) => {
    const orderOf = (belief: Belief) =>
      (belief.hypothesis.id === chosenId ? 0 : 4) +
      (isTaken(belief) ? 0 : 2) +
      (belief.standing === "Live" ? 0 : 1);
    return (
      orderOf(first) - orderOf(second) || compareByLikelihood(first, second)
    );
  };
  return beliefs.filter(
    (belief, index) =>
      !beliefs.some(
        (other, otherIndex) =>
          isDrawnAlike(other, belief) &&
          other.hypothesis.label === belief.hypothesis.label &&
          (isAhead(other, belief) < 0 ||
            (isAhead(other, belief) === 0 && otherIndex < index)),
      ),
  );
}

/**
 * The hypotheses that have bars at an event, over the stretch where one is given: those the notes have not ruled out,
 * leaving out any that had already been set aside at the event before, so that a hypothesis is struck through for one event before it goes.
 */
export function shownAt(
  analysis: Analysis,
  eventIndex: number,
  stretch?: Stretch,
): readonly Belief[] {
  const wasSetAside = (id: string) =>
    eventIndex > 0 &&
    (standingIn(analysis, id, eventIndex - 1) ?? "Live") !== "Live";
  return beliefsOver(analysis, eventIndex, stretch).filter(
    (belief) =>
      belief.standing === "Live" ||
      (belief.standing === "SetAside" && !wasSetAside(belief.hypothesis.id)),
  );
}

/**
 * Whether a hypothesis is shown alongside the given interpretation: any outside the Roman numerals and chords lanes, the chosen one,
 * the numerals the interpretation takes, so that each chord has its numeral in the one key heard there,
 * a reading of a chord's numeral as an embellishing chord, such as a cadential six-four, where the interpretation takes that numeral,
 * and the chords over a reading of the bass that the interpretation takes. With no interpretation given, every hypothesis is shown.
 * What a hypothesis rests on is what it rests on after the given event.
 */
export function alongsideFilter(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
): (belief: Belief) => boolean {
  if (memberIds === undefined) return () => true;
  const isOverBassTaken = (hypothesis: Hypothesis) => {
    const basses = groundIdsAt(analysis, eventIndex, hypothesis.id)
      .flatMap((id) => hypothesisOf(analysis, id) ?? [])
      .filter((ground) => ground.layer === "Voice");
    return basses.length === 0 || basses.some((bass) => memberIds.has(bass.id));
  };
  const readsNumeralTaken = (belief: Belief) =>
    READINGS_OF_A_NUMERAL.includes(belief.hypothesis.pattern?.id ?? "") &&
    groundIdsAt(analysis, eventIndex, belief.hypothesis.id).some(
      (id) =>
        memberIds.has(id) &&
        hypothesisOf(analysis, id)?.layer === "Function" &&
        beliefIn(analysis, id, eventIndex)?.span.start === belief.span.start,
    );
  return (belief) => {
    const { hypothesis } = belief;
    return (
      hypothesis.id === chosenId ||
      (hypothesis.layer === "Function" &&
        (memberIds.has(hypothesis.id) || readsNumeralTaken(belief))) ||
      (hypothesis.layer === "Harmony" && isOverBassTaken(hypothesis)) ||
      !FILTERED_LAYERS.includes(hypothesis.layer)
    );
  };
}

/**
 * The patterns that read the chord of one Roman numeral as embellishing a harmony in the numeral's key, and so are a reading of that chord beside its numeral.
 * They are shown wherever the interpretation takes the numeral, likely or not, since the interpretation would otherwise hide them behind the bare numeral.
 */
const READINGS_OF_A_NUMERAL: readonly string[] = [
  cadentialSixFour.id,
  passingDominantChord.id,
  neighborDominantChord.id,
];

/** The lanes that show only what goes with the interpretation followed, since they would otherwise repeat each chord or numeral once for each reading under it. */
const FILTERED_LAYERS: readonly Layer[] = ["Function", "Harmony"];
