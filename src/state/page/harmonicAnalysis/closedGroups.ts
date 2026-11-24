/**
 * A group of phrases closed by a strong cadence ends with that cadence (Caplin, Cadence, p. 16): its end is fixed by the cadence,
 * so its bar is drawn up to the end of the cadence's bar with a firm edge, and it is named for the kind of cadence that closes it.
 */
import {
  type Analysis,
  groundIdsAt,
  type Hypothesis,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  heardUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { cadencedGroup } from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";

/**
 * Where a reading of the groups or phrases row ends, so that readings ending at the same place can be told apart from those ending elsewhere:
 * where the last of the cadences it rests on ends, since a cadence fixes the end of what it closes, or else where its own stretch ends.
 * Nothing while it is still going on with no cadence yet.
 */
export function endOf(
  analysis: Analysis,
  eventIndex: number,
  belief: Belief,
): number | undefined {
  const until = heardUntil(analysis, eventIndex);
  const ends = cadencesOf(analysis, eventIndex, belief.hypothesis.id).map(
    ({ span }) => span.end ?? until,
  );
  return ends.length === 0 ? belief.span.end : Math.max(...ends);
}

/**
 * The kind of cadence a group of phrases closes with, as in "half cadence": that of the likeliest cadence it rests on.
 * Nothing for any other reading, or where cadences of different kinds are as likely there.
 */
export function closingCadenceKindOf(
  analysis: Analysis,
  eventIndex: number,
  hypothesis: Hypothesis,
): string | undefined {
  if (hypothesis.pattern?.id !== cadencedGroup.id) return undefined;
  const cadences = cadencesOf(analysis, eventIndex, hypothesis.id);
  const likeliest = Math.max(...cadences.map((each) => each.likelihood));
  const kinds = new Set(
    cadences
      .filter((each) => each.likelihood >= likeliest - TOLERANCE)
      .map(({ hypothesis }) => kindOf(hypothesis)),
  );
  return kinds.size === 1 ? [...kinds][0] : undefined;
}

/**
 * The bars shown, with each group closed by a cadence drawn up to the end of the last cadence it rests on, and said to be closed, for its firm edge.
 * A group still heading for its cadence, and every other bar, is given back as it is.
 */
export function withClosedEnds(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Shown[] {
  return shown.map((bar) => {
    const { belief } = bar;
    if (belief.hypothesis.pattern?.id !== cadencedGroup.id) return bar;
    const end = endOf(analysis, eventIndex, belief);
    return end === undefined || end <= belief.span.start
      ? bar
      : {
          ...bar,
          belief: { ...belief, span: { ...belief.span, end } },
          isClosed: true,
        };
  });
}

/** The cadences a reading rests on after the event. */
function cadencesOf(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly Belief[] {
  return groundIdsAt(analysis, eventIndex, id).flatMap((ground) => {
    const belief = beliefIn(analysis, ground, eventIndex);
    return belief?.hypothesis.layer === "Cadence" ? [belief] : [];
  });
}

/** A cadence's kind in words that can follow "a", as "half cadence" for "Half cadence in A minor". */
function kindOf(cadence: Hypothesis): string {
  const name = cadence.pattern?.name ?? cadence.label.replace(KEY_AT_END, "");
  return name.charAt(0).toLowerCase() + name.slice(1);
}

const KEY_AT_END = / in [A-G][♯♭𝄪𝄫]* (major|minor)$/u;

const TOLERANCE = 1e-9;
