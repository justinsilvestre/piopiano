/** What the summary after a Learn or Perform run says and offers. */

import { sum } from "#core/list.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Section } from "#state/library/section.ts";
import * as Section_ from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";
import type { LastRun, Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Review } from "#state/page/pieceReview.ts";
import type * as PieceTroubleSpot from "#state/page/pieceTroubleSpot.ts";
import type { Summary as PerformSummary } from "#state/play/engine.ts";
import type { Summary as LearnSummary } from "#state/practice/engine.ts";
import { withoutMistimedNotes } from "#state/progress/mistimedNotes.ts";
import * as Score from "#state/progress/score.ts";
import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import * as Hand from "#state/score/hand.ts";
import { type Session, sectionsForPiece } from "#state/session.ts";
import * as Format from "#state/ui/format.ts";

/** An action the summary offers besides returning to the score. */
export type SummaryAction =
  | Readonly<{ kind: "NextSection"; section: Section; enclosing: boolean }>
  | Readonly<{
      kind: "PracticeTroubleSpot";
      range: MeasureRange;
      hand: Hand.Hand | undefined;
    }>
  | Readonly<{ kind: "BothHands" }>
  | Readonly<{ kind: "BackToSection"; name: string | undefined }>
  | Readonly<{ kind: "Again" }>;

/**
 * The actions the summary offers besides returning to the score, the main one first.
 * After a run that started partway through its range, or that went back from a trouble spot, going again from the range's start leads.
 * After a run over a trouble spot, the main action leads on once the run reaches Gold: to both hands,
 * then back to the section or larger trouble spot it was found in; below Gold, a smaller trouble spot leads, if one is offered.
 * After any other run, the next section leads when the run reached Gold, and otherwise the trouble spot, if one is offered.
 */
export function summaryActions(
  session: Session,
  model: Model,
  lastRun: LastRun,
): readonly SummaryAction[] {
  const isGold =
    Score.ofAttempt(lastRun.attempt).percent >= Score.goldThreshold;
  return model.troubleSpot === undefined
    ? rangeActions(session, model, lastRun, isGold)
    : troubleSpotActions(session, model, lastRun, isGold);
}

const again = { kind: "Again" } as const;

function troubleSpotActions(
  session: Session,
  model: Model,
  lastRun: LastRun,
  isGold: boolean,
): readonly SummaryAction[] {
  const offer = Piece.troubleSpotOffer(model);
  const onward = isGold ? [onwardAction(session, model, lastRun)] : [];
  const smaller = isGold || offer === undefined ? [] : [practiceAction(offer)];
  return lastRun.attempt.partialFrom === undefined && !Piece.wentBack(model)
    ? [...onward, ...smaller, again]
    : [again, ...onward, ...smaller];
}

/** The way on from a trouble spot mastered: both hands when one hand stumbled, then back to what it was found in. */
function onwardAction(
  session: Session,
  model: Model,
  lastRun: LastRun,
): SummaryAction {
  const practice = model.troubleSpot;
  if (lastRun.attempt.hands !== "Both" && practice?.hands === "Both")
    return { kind: "BothHands" };
  const outer = practice?.outer?.range;
  return {
    kind: "BackToSection",
    name:
      outer === undefined
        ? originName(session, model, practice?.sectionId)
        : Section_.rangeName(outer.first, outer.last).toLowerCase(),
  };
}

/** The action that accepts a trouble spot offer, naming the one hand it switches to, if any. */
export function practiceAction(offer: PieceTroubleSpot.Offer): SummaryAction {
  return {
    kind: "PracticeTroubleSpot",
    range: offer.range,
    hand: offer.switchesTo,
  };
}

function rangeActions(
  session: Session,
  model: Model,
  lastRun: LastRun,
  isGold: boolean,
): readonly SummaryAction[] {
  const next =
    isGold && model.origin === "FromLibrary"
      ? nextSection(session, model)
      : undefined;
  const offer = Piece.troubleSpotOffer(model);
  const againLeads =
    lastRun.attempt.partialFrom !== undefined || Piece.wentBack(model);
  return [
    ...(againLeads ? [again] : []),
    ...(next === undefined
      ? []
      : [
          {
            kind: "NextSection",
            section: next,
            enclosing: encloses(next, Piece.selectedSection(session, model)),
          } as const,
        ]),
    ...(offer === undefined ? [] : [practiceAction(offer)]),
    ...(againLeads ? [] : [again]),
  ];
}

/** Whether a section holds every measure of another, which is `undefined` for the whole piece. */
function encloses(section: Section, other: Section | undefined): boolean {
  return (
    other !== undefined &&
    section.startMeasure <= other.startMeasure &&
    section.endMeasure >= other.endMeasure
  );
}

/** The name of the saved section a trouble spot was found in, or `undefined` for the whole piece. */
function originName(
  session: Session,
  model: Model,
  sectionId: string | undefined,
): string | undefined {
  return sectionsForPiece(model.piece.id, session).find(
    (section) => section.id === sectionId,
  )?.name;
}

export function summaryActionLabel(action: SummaryAction): string {
  switch (action.kind) {
    case "NextSection":
      if (action.section.id === action.section.pieceId)
        return "Play the whole piece ›";
      return action.enclosing
        ? `Play all of ${action.section.name} ›`
        : `Next: ${action.section.name} ›`;
    case "PracticeTroubleSpot":
      return troubleSpotLabel(action.range, action.hand);
    case "BothHands":
      return "Play with both hands";
    case "BackToSection":
      return action.name === undefined
        ? "Back to the whole piece"
        : `Back to ${action.name}`;
    case "Again":
      return "Go again";
  }
}

/** The offer to practice the given measures, as in "Practice measures 11–13 with the right hand", naming the one hand to practice them with, if any. */
export function troubleSpotLabel(
  range: MeasureRange,
  hand: Hand.Hand | undefined,
): string {
  return `Practice ${Section_.rangeName(range.first, range.last).toLowerCase()}${hand === undefined ? "" : ` with the ${handName(hand)}`}`;
}

/**
 * A shorter offer to practice the given measures with one hand, for narrow screens, as in "Measures 11–13, right hand".
 * Without a hand to name, it is the same as `troubleSpotLabel`.
 */
export function troubleSpotShortLabel(
  range: MeasureRange,
  hand: Hand.Hand | undefined,
): string {
  return hand === undefined
    ? troubleSpotLabel(range, hand)
    : `${Section_.rangeName(range.first, range.last)}, ${handName(hand)}`;
}

function handName(hand: Hand.Hand): string {
  return hand === "RightHand" ? "right hand" : "left hand";
}

/** What the app does when the user takes a summary action. */
export function summaryActionMessage(action: SummaryAction): AppAction {
  switch (action.kind) {
    case "NextSection":
      return actions.pieceNextSectionPressed(action.section.id);
    case "PracticeTroubleSpot":
      return actions.pieceTroubleSpotChosen();
    case "BothHands":
      return actions.pieceBothHandsPressed();
    case "BackToSection":
      return actions.pieceBackToSectionPressed();
    case "Again":
      return actions.pieceAgainPressed();
  }
}

/**
 * Whether the run beat the best score with the same hands, and the medal it reached, such as "New best · Silver".
 * A run that sets no best score, over a range that is not a saved section or over part of a section, gives only its medal, if any.
 */
export function progress(
  lastRun: LastRun,
  score: Score.Score,
): string | undefined {
  const medal = Score.medal(score);
  const name = medal === undefined ? undefined : Score.medalLabel(medal);
  if (!setsBest(lastRun)) return name;
  if (isBetter(score, lastRun.previousBest)) {
    if (name === undefined) return "New best";
    const previous =
      lastRun.previousBest === undefined
        ? undefined
        : Score.medal(lastRun.previousBest);
    const previousMedal =
      previous === undefined ? undefined : Score.medalLabel(previous);
    return previousMedal !== name
      ? `New medal · ${name}`
      : `New best · ${name}`;
  }
  return name ?? "No medal yet";
}

/** Whether a run can set its section's best score: a run through every step of a saved section or the whole piece. */
function setsBest(lastRun: LastRun): boolean {
  return (
    lastRun.attempt.sectionId !== "" &&
    lastRun.attempt.partialFrom === undefined
  );
}

function isBetter(score: Score.Score, previous: Score.Score | undefined) {
  return (
    previous === undefined ||
    score.percent > previous.percent ||
    (score.perfect && !previous.perfect)
  );
}

export function target(score: Score.Score): string {
  const next = Score.nextMedal(score);
  if (next === undefined) return "A perfect run";
  const [medal, percent] = next;
  return medal === "Perfect"
    ? "Score 100% with no mistakes for Perfect"
    : `Score ${Score.percentLabel(percent)} for ${Score.medalLabel(medal)}`;
}

export function learnBreakdown(
  summary: LearnSummary,
  durationMs: number,
): string {
  return [
    `Notes ${Score.percentLabel(summary.accuracy)}`,
    `Wrong notes ${summary.wrongCount}`,
    Format.duration(durationMs),
    Hand.handsLabel(summary.hands),
  ].join(" · ");
}

/**
 * The details of a Perform run: its notes, timing, wrong notes, length, hands, and tempo.
 * Notes counted as played out of time in the run's mistakes are not counted again as wrong notes.
 */
export function performBreakdown(
  lastRun: LastRun,
  review: Review | undefined,
  summary: PerformSummary,
  durationMs: number,
): string {
  const wrongCount =
    review === undefined
      ? summary.wrongCount
      : sum(
          withoutMistimedNotes(review.hands, review.steps, review.mistakes).map(
            (stepMistakes) => stepMistakes.wrong.length,
          ),
        );
  return [
    `Notes ${Score.percentLabel(summary.notes)}`,
    `In time ${summary.timing === undefined ? "–" : Score.percentLabel(summary.timing)}`,
    `Wrong notes ${wrongCount}`,
    Format.duration(durationMs),
    Hand.handsLabel(summary.hands),
    `Tempo ${lastRun.attempt.tempoPercent}%`,
  ].join(" · ");
}

/** What becomes of the run, or `undefined` for a run over a trouble spot, which needs no note. */
export function note(model: Model): string | undefined {
  if (model.origin === "Generated")
    return "A run to the end with the hands it asks for lets the app offer it from memory.";
  if (model.troubleSpot !== undefined) return undefined;
  if (Piece.activeSectionId(model) === undefined)
    return "Save this range as a section to track progress on it.";
  if (model.lastRun?.attempt.partialFrom !== undefined)
    return "Recorded in this section's history. Only runs through the whole section count toward its scores.";
  return "Recorded in this section's progress.";
}

/** What the run went over, with the measure it began at when it began partway through. */
export function rangeName(session: Session, model: Model): string {
  const name = activeRangeName(session, model);
  const from = model.lastRun?.attempt.partialFrom;
  return from === undefined ? name : `${name}, from measure ${from}`;
}

function activeRangeName(session: Session, model: Model): string {
  if (model.temporaryRange !== undefined) {
    const [start, end] = model.temporaryRange;
    return Section_.rangeName(start, end);
  }
  return Piece.selectedSection(session, model)?.name ?? "Whole piece";
}

export function nextSection(
  session: Session,
  model: Model,
): Section | undefined {
  const sectionId = Piece.activeSectionId(model);
  const outline = Piece.outline(session, model);
  return sectionId === undefined || outline === undefined
    ? undefined
    : SectionOutline.next(sectionId, outline);
}
