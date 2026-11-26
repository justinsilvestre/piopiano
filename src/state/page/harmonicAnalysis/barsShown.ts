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
  beliefsAt,
  beliefsOver,
  compareByLikelihood,
  standingIn,
} from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import {
  cadentialSixFour,
  neighborDominantChord,
  passingDominantChord,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { DroppedKey } from "#state/page/harmonicAnalysis/droppedKeys.ts";
import { isHeldHarmony } from "#state/page/harmonicAnalysis/heldHarmony.ts";
import {
  augmentedSixthUntakenFilter,
  behindNumeralTakenFilter,
} from "#state/page/harmonicAnalysis/numeralsBeside.ts";
import { isPartOfPeriod } from "#state/page/harmonicAnalysis/phraseForms.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";

/** A line of the groups or phrases row. */
export type Line = 1 | 2 | 3 | 4;

/** A hypothesis with a bar. */
export type Shown = Readonly<{
  belief: Belief;
  /** Whether the hypothesis rests on another of its lane, and so lies beneath equally likely hypotheses that stand on their own. */
  isDerived: boolean;
  /** Whether the way of hearing followed takes the hypothesis, where that is known. */
  isTaken?: boolean;
  /** Where the bar is only a trace of a key offered earlier and dropped since, what the trace says. */
  dropped?: DroppedKey;
  /** The hypothesis whose bar this one is drawn beneath, as a chord offered behind another is (see `chordsBehind.ts`). */
  beneath?: string;
  /** Whether the bar is drawn as a tail over only the stretch before the bar it is beneath begins, joined to it. */
  isTail?: boolean;
  /** Whether the bar is drawn as a tab joined to the underside of the bar it is beneath, as a tonicization is to its key's bar (see `tabs.ts`). */
  isTab?: boolean;
  /**
   * Where the bar is drawn as a bracket, the readings of its row whose bars it takes in, in order: it is drawn right under them,
   * from the start of the first to the end of the last.
   */
  takesIn?: readonly string[];
  /** The same group or phrase from other beginnings, drawn as marks on the bar's line rather than as bars of their own (see `beginnings.ts`). */
  beginnings?: readonly Belief[];
  /** Whether the bar is a group of phrases closed by its cadence, drawn up to the cadence's end with a firm edge (see `closedGroups.ts`). */
  isClosed?: boolean;
  /**
   * The line of its row the bar belongs on, where the row's lines are drawn by what each is for (see `lines.ts`):
   * 1 for the way of hearing followed, 2 for the form its phrases make, 3 for the likeliest other division, and 4 for the form that division's phrases make.
   */
  line?: Line;
}>;

/**
 * The hypotheses with bars at an event: those shown there (see `shownAt`) that go with the interpretation given (see `alongsideFilter`),
 * leaving out phrases, groups of phrases and pairs of chords far less likely than their rivals (see `worthABarFilter`), those a user could not tell from a likelier one, and those that another stands in for.
 * A hypothesis stands in for one it rests on when both lie in the same lane over the same stretch and it is no less likely:
 * it names the same music more exactly, as "Parallel period" does for "Period", or "Sentence" for "Phrase".
 * An antecedent or consequent does not stand in for a phrase the interpretation takes: the phrase keeps its bar, and the period names its parts.
 * The chosen hypothesis always has its bar.
 */
export function barsShownAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
  stretch?: Stretch,
): readonly Shown[] {
  const isWorthABar = worthABarFilter(analysis, eventIndex, chosenId);
  const isAlongside = alongsideFilter(
    analysis,
    eventIndex,
    memberIds,
    chosenId,
  );
  const alongside = shownAt(analysis, eventIndex, stretch).filter(
    (belief) => isWorthABar(belief) && isAlongside(belief),
  );
  const isTaken = (belief: Belief) =>
    memberIds?.has(belief.hypothesis.id) ?? true;
  const distinct = withoutLookAlikes(alongside, isTaken, chosenId);
  const groundsOf = (belief: Belief) =>
    groundIdsAt(analysis, eventIndex, belief.hypothesis.id);
  const standsInFor = (specific: Belief, general: Belief) =>
    specific.standing === "Live" &&
    !(isPartOfPeriod(specific.hypothesis) && isTaken(general)) &&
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
      isTaken: isTaken(belief),
    }));
}

const TOLERANCE = 1e-9;

/**
 * Whether a reading is worth a bar of its own: the chosen one, and any other reading unless it is far less likely than its rivals and is a phrase,
 * a group of phrases, or a pair of chords. The engine weighs many ways of dividing a long passage into phrases and grouping them,
 * and the far less likely ones would bury those worth comparing. A pair of chords far less likely says nothing its chords do not, which keep their bars.
 * A chord of its own notes is not a pair, though it may rest on several chords, as one offered behind several readings of its leader does.
 */
function worthABarFilter(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): (belief: Belief) => boolean {
  const rankOf = rankFinder(analysis, eventIndex);
  const isPairOfChords = ({ hypothesis }: Belief) =>
    hypothesis.layer === "Harmony" &&
    hypothesis.noteIds === undefined &&
    !isHeldHarmony(hypothesis) &&
    groundIdsAt(analysis, eventIndex, hypothesis.id).filter(
      (id) => hypothesisOf(analysis, id)?.layer === "Harmony",
    ).length > 1;
  return (belief) =>
    !(
      LAYERS_OF_MANY_WAYS.includes(belief.hypothesis.layer) ||
      isPairOfChords(belief)
    ) ||
    belief.hypothesis.id === chosenId ||
    rankOf(belief) !== "FarBehind";
}

/** The rows where the engine weighs so many ways of hearing a long passage that the far less likely ones are left out. */
const LAYERS_OF_MANY_WAYS: readonly Layer[] = ["Group", "Phrase"];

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
 * a reading of a chord as an embellishing chord, such as a cadential six-four, beside a numeral the interpretation takes (see `besideNumeralTakenFilter`),
 * the numeral of a chord offered behind the chord of a numeral it takes, in that numeral's key (see `behindNumeralTakenFilter`),
 * the numeral of an augmented sixth chord it takes where it takes none of that chord (see `augmentedSixthUntakenFilter`),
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
  const besideTaken = [
    besideNumeralTakenFilter,
    behindNumeralTakenFilter,
    augmentedSixthUntakenFilter,
  ].map((filter) => filter(analysis, eventIndex, memberIds));
  return (belief) => {
    const { hypothesis } = belief;
    return (
      hypothesis.id === chosenId ||
      (hypothesis.layer === "Function" &&
        (memberIds.has(hypothesis.id) ||
          besideTaken.some((isBeside) => isBeside(belief)))) ||
      (hypothesis.layer === "Harmony" && isOverBassTaken(hypothesis)) ||
      !FILTERED_LAYERS.includes(hypothesis.layer)
    );
  };
}

/**
 * Whether a reading of a chord as an embellishing chord lies beside a numeral the interpretation takes where the reading begins:
 * one over the same chord, or in the same key. Such a reading is another way of hearing the numeral's chord, so it is shown, likely or not,
 * while numerals in keys the interpretation does not take there stay hidden. A triad is a tonic six-four in one key only,
 * and a V heard as decorated by a cadential six-four needs that key's own third above its bass, so a chord has at most one cadential six-four beside it.
 */
function besideNumeralTakenFilter(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): (belief: Belief) => boolean {
  const groundsOf = (id: string) => groundIdsAt(analysis, eventIndex, id);
  const isAt = (time: number, belief: Belief | undefined) =>
    belief !== undefined &&
    belief.span.start <= time &&
    (belief.span.end === undefined || belief.span.end > time);
  const numeralsTakenAt = (time: number) =>
    beliefsAt(analysis, eventIndex).filter(
      (each) =>
        each.hypothesis.layer === "Function" &&
        memberIds.has(each.hypothesis.id) &&
        isAt(time, each),
    );
  return ({ hypothesis, span }) => {
    if (!READINGS_BESIDE_A_NUMERAL.includes(hypothesis.pattern?.id ?? ""))
      return false;
    const read = groundsOf(hypothesis.id).filter(
      (id) =>
        hypothesisOf(analysis, id)?.layer === "Function" &&
        beliefIn(analysis, id, eventIndex)?.span.start === span.start,
    );
    const chordsAndKeys = new Set(read.flatMap(groundsOf));
    return numeralsTakenAt(span.start).some((numeral) =>
      groundsOf(numeral.hypothesis.id).some((id) => chordsAndKeys.has(id)),
    );
  };
}

/** The patterns that read the chord of one Roman numeral as embellishing a harmony in the numeral's key. */
export const READINGS_BESIDE_A_NUMERAL: readonly string[] = [
  cadentialSixFour.id,
  passingDominantChord.id,
  neighborDominantChord.id,
];

/** The lanes that show only what goes with the interpretation followed, since they would otherwise repeat each chord or numeral once for each reading under it. */
export const FILTERED_LAYERS: readonly Layer[] = ["Function", "Harmony"];
