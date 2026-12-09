import { actions } from "#state/app/appAction.ts";
import {
  type LastRun,
  type Model,
  summaryMainActionId,
} from "#state/page/piece.ts";
import { measuresSentence } from "#state/page/pieceReview.ts";
import {
  learnBreakdown,
  note,
  performBreakdown,
  progress,
  rangeName,
  summaryActionLabel,
  summaryActionMessage,
  summaryActions,
  target,
} from "#state/page/pieceSummary.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Session } from "#state/session.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { Medal } from "#view/ui/Medal.tsx";

/** The summary after a Learn or Perform run, leading with the run's score and medal progress. */
export function PieceSummary({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  const { activity, lastRun } = model;
  if (lastRun === undefined) return null;
  switch (activity.kind) {
    case "LearnSummary":
      return (
        <Card
          session={session}
          model={model}
          lastRun={lastRun}
          breakdown={learnBreakdown(activity.summary, activity.durationMs)}
        />
      );
    case "PerformSummary":
      return (
        <Card
          session={session}
          model={model}
          lastRun={lastRun}
          breakdown={performBreakdown(
            lastRun,
            model.review,
            activity.summary,
            activity.durationMs,
          )}
        />
      );
    default:
      return null;
  }
}

function Card({
  session,
  model,
  lastRun,
  breakdown,
}: {
  session: Session;
  model: Model;
  lastRun: LastRun;
  breakdown: string;
}) {
  const dispatch = useAppDispatch();
  const { mode } = lastRun.attempt;
  const score = Score.ofAttempt(lastRun.attempt);
  const mistakes =
    model.review === undefined ? undefined : measuresSentence(model.review);
  const progressLine = progress(lastRun, score);
  const noteLine = note(model);
  return (
    <div
      className="summary"
      data-sticky-footer=""
      role="dialog"
      aria-label={`${Attempt.modeLabel(mode)} summary`}
    >
      <h2>{`${Attempt.modeLabel(mode)} · ${rangeName(session, model)}`}</h2>
      <div className="summary-score">
        <Medal mode={mode} score={score} />
        <div>
          {progressLine === undefined ? null : (
            <p className="summary-progress">{progressLine}</p>
          )}
          <p className="medal-target">{target(score)}</p>
        </div>
      </div>
      {mistakes === undefined ? null : (
        <p className="summary-mistakes">{mistakes}</p>
      )}
      <p className="summary-breakdown">{breakdown}</p>
      {noteLine === undefined ? null : (
        <p className="summary-note">{noteLine}</p>
      )}
      <div className="button-row">
        {summaryActions(session, model, lastRun).map((action, position) => (
          // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
          <button
            key={action.kind}
            id={position === 0 ? summaryMainActionId : undefined}
            className={position === 0 ? "button button-primary" : "button"}
            onClick={() => dispatch(summaryActionMessage(action))}
          >
            {summaryActionLabel(action)}
          </button>
        ))}
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button button-quiet"
          onClick={() => dispatch(actions.pieceSummaryDismissed())}
        >
          Close
        </button>
      </div>
    </div>
  );
}
