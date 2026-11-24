/**
 * The moments at which experts label one of the ideas the engine knows, whether the other expert names the same thing there,
 * and what the engine does there, at the time and in hindsight.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  isCadentialSixFourAgainstDominant,
  isSameTriad,
} from "../analysts/analyst-comparison.ts";
import { wasFollowedAt } from "../readings/followed-offering.ts";
import { eventOf } from "../readings/label-agreement.ts";
import {
  readingAt,
  type Standing,
  standingOf,
  type Target,
} from "../readings/reading-standing.ts";
import { isSameKey } from "../readings/same-reading.ts";
import { stretchesOf } from "../readings/time-agreement.ts";
import {
  appliedKeyOf,
  expertChordOf,
  type Idea,
  ideasOf,
} from "../references/idea-of-label.ts";
import type { MeasureSpan, PlacedLabel } from "../references/place-labels.ts";
import {
  type LabelEvents,
  type PatternReading,
  type PatternStanding,
  patternStandingOf,
} from "./idea-pattern.ts";

/**
 * Whether the other expert names the same thing at the moment: the same chord in the same key (or, for a change of key, the same new key
 * within a measure), the same chord under another key, something else, or there is no other expert.
 */
export type Agreement =
  | "Both"
  | "SameChordOtherKey"
  | "OneExpert"
  | "OnlyExpert";

export type IdeaMoment = Readonly<{
  idea: Idea;
  expert: string;
  label: PlacedLabel;
  agreement: Agreement;
}>;

/** Where the expert's reading stands, with the engine preferring the expert's chord under another key told apart. */
export type MomentStanding = Standing | "PreferredOtherKey";

/** The key the engine prefers at an applied chord: the expert's key, the key the chord points to, or another. */
export type AppliedKeyHeard = "Home" | "AppliedTo" | "Other";

export type StandingThen = Readonly<{
  standing: MomentStanding;
  likelihood: number;
  appliedKeyHeard: AppliedKeyHeard | undefined;
}>;

export type IdeaResult = Readonly<{
  idea: Idea;
  agreement: Agreement;
  expert: string;
  measure: number;
  beat: number;
  numeral: string;
  key: Key;
  atTheTime: StandingThen;
  hindsight: StandingThen;
  /**
   * Where the idea's own pattern stands, for an idea the engine has one for: at the time, a measure after the label ends,
   * since the pattern rests on the chord that follows; and in hindsight. Each over the label's whole span, and over its events up to its first alone.
   */
  pattern: (PatternThen & Readonly<{ byFirstEvent: PatternThen }>) | undefined;
}>;

type PatternThen = Readonly<{
  atTheTime: PatternStanding;
  hindsight: PatternStanding;
}>;

type Expert = Readonly<{ name: string; labels: readonly PlacedLabel[] }>;
type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">;

/** Every expert's moments, each moment that both experts name alike counted once, under the first expert. */
export function ideaMomentsOf(
  experts: readonly Expert[],
): readonly IdeaMoment[] {
  return experts.flatMap((expert, index) => {
    const other = experts[index === 0 ? 1 : 0];
    return expert.labels.flatMap((label, position) =>
      ideasOf(label, neighboursIn(expert.labels, position)).flatMap((idea) => {
        const agreement = agreementOf(idea, label, other);
        const isCountedFirst =
          index > 0 && agreement === "Both" && namesIdea(other, label, idea);
        return isCountedFirst
          ? []
          : [{ idea, expert: expert.name, label, agreement }];
      }),
    );
  });
}

function agreementOf(
  idea: Idea,
  label: PlacedLabel,
  other: Expert | undefined,
): Agreement {
  if (other === undefined) return "OnlyExpert";
  if (idea === "KeyChange")
    return changesKeyNear(other, label) ? "Both" : "OneExpert";
  const theirs = labelAt(other.labels, label.onset);
  if (theirs === undefined || !isSameExpertChord(label, theirs))
    return "OneExpert";
  return isSameKey(theirs.key, label.key) ? "Both" : "SameChordOtherKey";
}

function isSameExpertChord(one: PlacedLabel, other: PlacedLabel): boolean {
  const ones = { key: one.key, chord: expertChordOf(one) };
  const others = { key: other.key, chord: expertChordOf(other) };
  return (
    isSameTriad(ones.chord, others.chord) ||
    isCadentialSixFourAgainstDominant(ones, others)
  );
}

/** Whether the other expert changes to the same key within a measure of the label. */
function changesKeyNear(other: Expert, label: PlacedLabel): boolean {
  return other.labels.some(
    (each, position) =>
      Math.abs(each.measure - label.measure) <= 1 &&
      isSameKey(each.key, label.key) &&
      ideasOf(each, neighboursIn(other.labels, position)).includes("KeyChange"),
  );
}

/** Whether the other expert's label at the moment is itself an instance of the idea. */
function namesIdea(other: Expert | undefined, label: PlacedLabel, idea: Idea) {
  const position = other?.labels.findIndex(
    (each) => each.onset <= label.onset + 1e-9 && label.onset < each.end - 1e-9,
  );
  if (other === undefined || position === undefined || position < 0)
    return false;
  const theirs = other.labels[position];
  return (
    theirs !== undefined &&
    ideasOf(theirs, neighboursIn(other.labels, position)).includes(idea)
  );
}

const labelAt = (labels: readonly PlacedLabel[], time: number) =>
  labels.find((each) => each.onset <= time + 1e-9 && time < each.end - 1e-9);

const neighboursIn = (labels: readonly PlacedLabel[], position: number) => ({
  previous: labels[position - 1],
  next: labels[position + 1],
});

/** What the engine does at each moment, given every snapshot of the passage, one per event, each event's onset, and the measures' spans. */
export function ideaResultsOf(
  moments: readonly IdeaMoment[],
  snapshots: readonly Reading[],
  eventOnsets: readonly number[],
  spans: ReadonlyMap<number, MeasureSpan> = new Map(),
): readonly IdeaResult[] {
  const last = snapshots.at(-1);
  return moments.flatMap((moment) => {
    const event = eventOf(moment.label, eventOnsets);
    const atTheTime =
      snapshots[stretchesOf(moment.label, eventOnsets).at(-1)?.event ?? -1];
    if (event === undefined || atTheTime === undefined || last === undefined)
      return [];
    const { label } = moment;
    const after = eventAMeasureAfter(label, eventOnsets, spans);
    const aMeasureAfter = snapshots[after];
    return [
      {
        idea: moment.idea,
        agreement: moment.agreement,
        expert: moment.expert,
        measure: label.measure,
        beat: label.beat,
        numeral: label.numeral,
        key: label.key,
        atTheTime: standingThen(moment, atTheTime, event),
        hindsight: standingThen(moment, last, event),
        pattern: patternThen(moment, labelEventsOf(label, eventOnsets, event), {
          atTheTime: aMeasureAfter && {
            ...aMeasureAfter,
            hasReached: wasFollowedAt(snapshots, after),
          },
          hindsight: {
            ...last,
            hasReached: wasFollowedAt(snapshots, snapshots.length - 1),
          },
        }),
      },
    ];
  });
}

function patternThen(
  { idea, label }: IdeaMoment,
  events: ReturnType<typeof labelEventsOf>,
  readings: Readonly<{
    atTheTime: PatternReading | undefined;
    hindsight: PatternReading;
  }>,
): IdeaResult["pattern"] {
  const over = (span: LabelEvents) => {
    const standingIn = (reading: PatternReading | undefined) =>
      reading && patternStandingOf(idea, label, reading, span);
    const atTheTime = standingIn(readings.atTheTime);
    const hindsight = standingIn(readings.hindsight);
    return atTheTime && hindsight && { atTheTime, hindsight };
  };
  const whole = over(events.whole);
  const byFirstEvent = over(events.byFirst);
  return whole && byFirstEvent && { ...whole, byFirstEvent };
}

/**
 * The label's events as heard, from the event already sounding when it begins to its last, and the same up to its first event (`eventOf`).
 */
function labelEventsOf(
  label: PlacedLabel,
  onsets: readonly number[],
  event: number,
): Readonly<{ whole: LabelEvents; byFirst: LabelEvents }> {
  const heard = stretchesOf(label, onsets);
  const first = Math.min(event, heard[0]?.event ?? event);
  return {
    whole: { first, last: Math.max(event, heard.at(-1)?.event ?? event) },
    byFirst: { first, last: event },
  };
}

/** The last event before a measure (the label's own measure's length) has passed since the label ends, or the passage's last event. */
function eventAMeasureAfter(
  label: PlacedLabel,
  onsets: readonly number[],
  spans: ReadonlyMap<number, MeasureSpan>,
): number {
  const until = label.end + (spans.get(label.measure)?.length ?? 0);
  return Math.max(0, onsets.filter((each) => each < until - 1e-9).length - 1);
}

function standingThen(
  { idea, label }: IdeaMoment,
  snapshot: Reading,
  event: number,
): StandingThen {
  const target: Target =
    idea === "KeyChange"
      ? { layer: "Key", key: label.key, chord: undefined }
      : { layer: "Chord", key: label.key, chord: expertChordOf(label) };
  const { standing, likelihood, heard } = standingOf(
    readingAt(snapshot),
    event,
    target,
  );
  const isOtherKey =
    standing === "Preferred" &&
    target.layer === "Chord" &&
    !isSameKey(heard.key, label.key);
  const appliedTo = idea === "Applied" ? appliedKeyOf(label) : undefined;
  return {
    standing: isOtherKey ? "PreferredOtherKey" : standing,
    likelihood,
    appliedKeyHeard:
      idea !== "Applied"
        ? undefined
        : isSameKey(heard.key, label.key)
          ? "Home"
          : appliedTo !== undefined && isSameKey(heard.key, appliedTo)
            ? "AppliedTo"
            : "Other",
  };
}
