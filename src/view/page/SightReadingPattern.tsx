/** The card of one pattern, opened from its chip: what the pattern is, how the user's recent exercises with it went, and a button to practice it. */

import type { Zone } from "#core/time.ts";
import { actions } from "#state/app/appAction.ts";
import {
  recentOutcomeCount,
  shareClass,
} from "#state/page/sightReadingPattern.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import type { Session } from "#state/session.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import type { Pattern } from "#state/sightReading/pattern.ts";
import * as Standing from "#state/sightReading/standing.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

type Outcome = Readonly<{ attempt: ExerciseAttempt; share: number }>;

export function SightReadingPattern({
  session,
  pattern,
  chip,
}: {
  session: Session;
  pattern: Pattern;
  chip: Summary.Chip;
}) {
  const dispatch = useAppDispatch();
  const outcomes = Standing.recentOutcomes(
    pattern.id,
    recentOutcomeCount,
    session.data.exercises,
    session.data.exerciseAttempts,
  );
  return (
    <div className="pattern-detail">
      <h4 className="pattern-detail-name">{pattern.name}</h4>
      <p>{pattern.explanation}</p>
      {chip.kind === "NotAvailableYet" ? (
        <p className="pattern-detail-note">
          Not enough passages in the available pieces use this pattern yet, so
          it can't be introduced.
        </p>
      ) : null}
      <div className="pattern-detail-outcomes">
        <OutcomeDots zone={session.zone} outcomes={outcomes} />
        <p className="pattern-detail-note">
          {Summary.outcomesSentence(outcomes.map((outcome) => outcome.share))}
        </p>
      </div>
      <button
        type="button"
        className="button button-primary"
        onClick={() =>
          dispatch(
            actions.sightReadingBeginPressed({
              kind: "PatternPractice",
              value: pattern.id,
            }),
          )
        }
      >
        Practice this pattern
      </button>
    </div>
  );
}

function OutcomeDots({
  zone,
  outcomes,
}: {
  zone: Zone;
  outcomes: readonly Outcome[];
}) {
  if (outcomes.length === 0) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup
    <div
      className="outcome-dots"
      role="group"
      aria-label="Recent exercises, most recent first"
    >
      {outcomes.map((outcome) => (
        <OutcomeDot key={outcome.attempt.id} zone={zone} outcome={outcome} />
      ))}
    </div>
  );
}

function OutcomeDot({
  zone,
  outcome: { attempt, share },
}: {
  zone: Zone;
  outcome: Outcome;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className={`outcome-dot ${shareClass(share)}`}
      aria-label={`Exercise on ${Format.date(zone, attempt.startedAt)}: ${Format.percent(share)} of the pattern's notes right`}
      onClick={() =>
        dispatch(
          actions.sightReadingBeginPressed({
            kind: "ViewAttempt",
            value: attempt.id,
          }),
        )
      }
    >
      {Format.percent(share)}
    </button>
  );
}
