/** What the summary after a Learn or Perform run says. */

import type { Section } from "#state/library/section.ts";
import * as Section_ from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";
import type { LastRun, Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Summary as PerformSummary } from "#state/play/engine.ts";
import type { Summary as LearnSummary } from "#state/practice/engine.ts";
import * as Score from "#state/progress/score.ts";
import * as Hand from "#state/score/hand.ts";
import type { Session } from "#state/session.ts";
import * as Format from "#state/ui/format.ts";

/** Whether the run beat the best score with the same hands, and the medal it reached, such as "New best · Silver". */
export function progress(lastRun: LastRun, score: Score.Score): string {
  const medal = Score.medal(score);
  const name = medal === undefined ? undefined : Score.medalLabel(medal);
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

export function performBreakdown(
  model: Model,
  summary: PerformSummary,
  durationMs: number,
): string {
  return [
    `Notes ${Score.percentLabel(summary.notes)}`,
    `In time ${summary.timing === undefined ? "–" : Score.percentLabel(summary.timing)}`,
    `Wrong notes ${summary.wrongCount}`,
    Format.duration(durationMs),
    Hand.handsLabel(summary.hands),
    `${model.tempoPercent}%`,
  ].join(" · ");
}

export function note(model: Model): string {
  if (model.origin === "Generated")
    return "A run to the end with the hands it asks for lets the app offer it from memory.";
  if (Piece.activeSectionId(model) === undefined)
    return "Save this range as a section to track progress on it.";
  return "Recorded in this section's progress.";
}

export function rangeName(session: Session, model: Model): string {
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
