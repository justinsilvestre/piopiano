/** The card for today's set on the sight-reading home: how far the set is and the button to go on, or the day's scores once it is done. */

import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import * as Calendar from "#state/calendar.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import { startLabel } from "#state/page/sightReadingToday.ts";
import * as PracticeDays from "#state/progress/practiceDays.ts";
import * as Session from "#state/session.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import type { Request } from "#state/sightReading/request.ts";
import * as Standing from "#state/sightReading/standing.ts";
import type { SightReading } from "#state/sightReading.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

export function SightReadingToday({
  session,
  sightReading,
}: {
  session: Session.Session;
  sightReading: SightReading;
}) {
  const done = Standing.doneToday(
    session.zone,
    session.now,
    session.data.exerciseAttempts,
  );
  return (
    <section className="training-card today-card">
      <div className="today-head">
        <h2 className="training-card-title">Today</h2>
        <Streak session={session} />
      </div>
      {done.length >= sightReading.dailyGoal ? (
        <SetDone done={done} />
      ) : (
        <SetInProgress doneCount={done.length} goal={sightReading.dailyGoal} />
      )}
      <PreparingNote session={session} />
    </section>
  );
}

function Streak({ session }: { session: Session.Session }) {
  const { current } = PracticeDays.streak(
    Calendar.dayKey(session.zone, session.now),
    Session.practiceDays(session),
  );
  return (
    <span className={clsx("streak-pill", current === 0 && "streak-pill-none")}>
      <span className="icon icon-flame" aria-hidden="true" />
      {current === 0 ? "No streak yet" : `${current}-day streak`}
    </span>
  );
}

function SetInProgress({
  doneCount,
  goal,
}: {
  doneCount: number;
  goal: number;
}) {
  return (
    <>
      <p className="today-count">
        <strong>{`${doneCount} of ${goal}`}</strong>
        {" today"}
      </p>
      <Pips doneCount={doneCount} goal={goal} />
      <BeginButton
        classes="button button-primary today-action"
        request={{ kind: "DailySet" }}
        label={startLabel(doneCount)}
      />
    </>
  );
}

/** One segment of a bar for each exercise of the daily goal, filled for those done today. */
function Pips({ doneCount, goal }: { doneCount: number; goal: number }) {
  const indexes = Array.from(
    { length: Math.max(0, goal) },
    (_, index) => index,
  );
  return (
    <div className="today-pips" aria-hidden="true">
      {indexes.map((index) => (
        <span
          key={index}
          className={clsx("today-pip", index < doneCount && "today-pip-done")}
        />
      ))}
    </div>
  );
}

function SetDone({ done }: { done: readonly ExerciseAttempt[] }) {
  const meanScores = Summary.meanScores(done);
  return (
    <>
      <p className="today-done">
        <span className="today-done-check" aria-hidden="true" />
        Done for today.
      </p>
      {meanScores === undefined ? null : <Scores scores={meanScores} />}
      <BeginButton
        classes="button today-action"
        request={{ kind: "ExtraExercise" }}
        label="Extra exercise"
      />
    </>
  );
}

function Scores({
  scores: { notes, timing, flow },
}: {
  scores: Summary.Scores;
}) {
  return (
    <dl className="today-scores">
      <Score label="Notes" value={Format.percent(notes)} />
      <Score label="Timing" value={Format.percentOrDash(timing)} />
      <Score label="Flow" value={Format.percent(flow)} />
    </dl>
  );
}

function Score({ label, value }: { label: string; value: string }) {
  return (
    <div className="today-score">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function BeginButton({
  classes,
  request,
  label,
}: {
  classes: string;
  request: Request;
  label: string;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className={classes}
      onClick={() => dispatch(actions.sightReadingBeginPressed(request))}
    >
      {label}
    </button>
  );
}

function PreparingNote({ session }: { session: Session.Session }) {
  const waiting = Session.piecesWaitingForAnalysis(session);
  if (waiting === 0) {
    return Session.isPreparingExercises(session) ? (
      <p className="preparing-note" role="status">
        Preparing exercises…
      </p>
    ) : null;
  }
  return (
    <p className="preparing-note" role="status">
      {`${Summary.preparingSentence(waiting)} More exercises will become available as this finishes.`}
    </p>
  );
}
