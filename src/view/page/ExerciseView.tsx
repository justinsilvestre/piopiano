import clsx from "clsx";
import { clamp } from "#core/basics.ts";
import { actions } from "#state/app/appAction.ts";
import {
  isCountdownOptional,
  type Model,
  type Verdict,
} from "#state/page/exercise.ts";
import * as ExerciseRun from "#state/page/exerciseRun.ts";
import {
  cursorOf,
  cursorState,
  encodeMarks,
  headerParts,
  highlighted,
  inputCheckText,
  invitation,
  isCheckingKeyboard,
  isUnderWay,
  keyboardCheckText,
  sourceLine,
  startingLevelName,
  zoomPercent,
} from "#state/page/exerciseView.ts";
import type { ScoreInfo } from "#state/page/piece.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import * as Session from "#state/session.ts";
import type { PatternResult } from "#state/sightReading/exerciseAttempt.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";

/** The exercise screen: a one-line header, the phase's controls, the excerpt's notation, and the result. */
export function ExerciseView({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const { run, verdict, placedAt } = model;
  return (
    <main className="page page-exercise">
      {placedAt !== undefined ? (
        <ExerciseViewPlaced level={placedAt} />
      ) : verdict !== undefined ? (
        <ExerciseViewVerdict session={session} verdict={verdict} />
      ) : run !== undefined ? (
        <>
          <ExerciseViewHeader model={model} run={run} />
          <ExerciseViewNoticeLine notice={model.notice} />
          <ExerciseViewPhaseControls
            session={session}
            model={model}
            run={run}
          />
          <ExerciseViewNotation
            run={run}
            isHidden={isCheckingKeyboard(model.isKeyboardHeard, run.phase)}
          />
          <ExerciseViewResults session={session} run={run} />
        </>
      ) : (
        <ExerciseViewEmpty session={session} notice={model.notice} />
      )}
    </main>
  );
}

function ExerciseViewEmpty({
  session,
  notice,
}: {
  session: Session.Session;
  notice: string | undefined;
}) {
  const dispatch = useAppDispatch();
  return (
    <>
      <ExerciseViewNoticeLine notice={notice} />
      <ExerciseViewEmptyMessage session={session} />
      <button
        type="button"
        className="button"
        onClick={() => dispatch(actions.exerciseDonePressed())}
      >
        Back to sight-reading
      </button>
    </>
  );
}

function ExerciseViewEmptyMessage({ session }: { session: Session.Session }) {
  const dispatch = useAppDispatch();
  const waiting = Session.piecesWaitingForAnalysis(session);
  if (waiting === 0)
    return (
      <p className="empty-state">
        No exercise fits your level and pieces right now. Add more pieces, or
        choose another level.
      </p>
    );
  return (
    <div className="empty-state" role="status">
      <p>{`${Summary.preparingSentence(waiting)} Try again in a moment.`}</p>
      <button
        type="button"
        className="button button-primary"
        onClick={() => dispatch(actions.exerciseRetryPressed())}
      >
        Try again
      </button>
    </div>
  );
}

function ExerciseViewNoticeLine({ notice }: { notice: string | undefined }) {
  if (notice === undefined) return null;
  return (
    <p className="exercise-notice" role="status">
      {notice}
    </p>
  );
}

// HEADER

function ExerciseViewHeader({
  model,
  run,
}: {
  model: Model;
  run: ExerciseRun.Run;
}) {
  const dispatch = useAppDispatch();
  return (
    <header className="exercise-header" data-sticky-header="">
      <p className="exercise-header-text">
        {headerParts(model, run).join(" · ")}
      </p>
      {isUnderWay(run.phase) ? (
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch(actions.exerciseStopPressed())}
        >
          Stop
        </button>
      ) : null}
    </header>
  );
}

// PHASES

function ExerciseViewPhaseControls({
  session,
  model,
  run,
}: {
  session: Session.Session;
  model: Model;
  run: ExerciseRun.Run;
}) {
  const { phase } = run;
  if (isCheckingKeyboard(model.isKeyboardHeard, phase))
    return (
      <p className="exercise-keyboard-check" role="status">
        {keyboardCheckText(session.midi)}
      </p>
    );
  switch (phase.kind) {
    case "Building":
    case "Rendering":
    case "Checking":
      return <p className="loading">Preparing the exercise…</p>;

    case "Introducing":
      return <ExerciseViewIntroduction patternId={phase.value} />;

    case "Looking":
      return (
        <ExerciseViewCountdown
          session={session}
          model={model}
          startedAt={phase.startedAt}
          heard={phase.heard}
        />
      );

    case "Playing":
      return (
        <p className="exercise-status" aria-live="polite">
          {PiecePlay.countingIn(phase.play) ? "Count-in…" : "Playing"}
        </p>
      );

    default:
      return null;
  }
}

function ExerciseViewIntroduction({ patternId }: { patternId: string }) {
  const dispatch = useAppDispatch();
  const pattern = Pattern.byId(patternId);
  const goOn = (
    <button
      type="button"
      className="button button-primary"
      onClick={() => dispatch(actions.exerciseIntroductionDone())}
    >
      Go on
    </button>
  );
  if (pattern === undefined) return goOn;
  return (
    <div className="pattern-card exercise-introduction">
      <h2>{`New: ${pattern.name}`}</h2>
      <p>{pattern.explanation}</p>
      {goOn}
    </div>
  );
}

function ExerciseViewCountdown({
  session,
  model,
  startedAt,
  heard,
}: {
  session: Session.Session;
  model: Model;
  startedAt: number;
  heard: number | undefined;
}) {
  const dispatch = useAppDispatch();
  const total = Level.bounds(
    session.data.sightReading?.level ?? Level.first,
  ).lookTimeSeconds;
  const isOff = model.countdownOff && isCountdownOptional(session);
  const left = clamp(0, total, ExerciseRun.lookSecondsLeft(session, startedAt));
  return (
    <div className="exercise-countdown">
      {isOff ? (
        <span className="exercise-countdown-text">
          Look it over, then start when ready
        </span>
      ) : (
        <span className="exercise-countdown-text" role="timer">
          {`${left} s to look it over`}
        </span>
      )}
      {isOff ? null : (
        <span className="exercise-countdown-bar" aria-hidden="true">
          <span style={{ width: `${(100 * left) / Math.max(1, total)}%` }} />
        </span>
      )}
      <button
        type="button"
        className="button button-primary"
        onClick={() => dispatch(actions.exerciseStartPressed())}
      >
        Start
      </button>
      {isCountdownOptional(session) ? (
        <label className="exercise-countdown-toggle">
          <input
            type="checkbox"
            checked={!model.countdownOff}
            onChange={() => dispatch(actions.exerciseCountdownToggled())}
          />
          Countdown
        </label>
      ) : null}
      <ExerciseViewInputCheck heard={heard} />
    </div>
  );
}

/**
 * Lets the user confirm that their instrument is heard before playing.
 * The invitation, the longest text, always takes up its space unseen, so that the shown text can change without moving anything.
 */
function ExerciseViewInputCheck({ heard }: { heard: number | undefined }) {
  return (
    <span className="exercise-input-check" role="status">
      <span className="exercise-input-check-space" aria-hidden="true">
        {invitation}
      </span>
      <span
        className={clsx({ "exercise-input-check-heard": heard !== undefined })}
      >
        {inputCheckText(heard)}
      </span>
    </span>
  );
}

// NOTATION

/** The excerpt's notation. While hidden, it is still drawn, unseen, so that it is ready the moment it is shown. */
function ExerciseViewNotation({
  run,
  isHidden,
}: {
  run: ExerciseRun.Run;
  isHidden: boolean;
}) {
  const dispatch = useAppDispatch();
  if (run.exercise.musicXml === "") return null;
  return (
    <div
      className={clsx("score-area exercise-score", {
        "exercise-score-hidden": isHidden,
      })}
      aria-hidden={isHidden || undefined}
    >
      <ScoreSheet
        properties={{
          xml: run.exercise.musicXml,
          marks: encodeMarks(run.phase),
        }}
        attributes={{
          zoom: String(zoomPercent),
          "cursor-index": String(cursorOf(run.phase)),
          "cursor-state": cursorState(run.phase),
          "highlight-measures": highlighted(run),
        }}
        events={{
          "score-loaded": (event) => {
            const { steps } = event.detail as ScoreInfo;
            dispatch(actions.exerciseScoreLoaded(steps));
          },
          "score-error": () => dispatch(actions.exerciseScoreFailed()),
        }}
      />
    </div>
  );
}

// RESULT

function ExerciseViewResults({
  session,
  run,
}: {
  session: Session.Session;
  run: ExerciseRun.Run;
}) {
  const dispatch = useAppDispatch();
  const { phase } = run;
  switch (phase.kind) {
    case "Finished":
      return (
        <>
          <ExerciseViewResult
            session={session}
            run={run}
            scores={phase.summary}
            patternResults={phase.patternResults}
          />
          <ExerciseViewResultButtons run={run} />
        </>
      );

    case "Reviewing":
      return (
        <>
          <ExerciseViewResult
            session={session}
            run={run}
            scores={phase.value}
            patternResults={phase.value.patternResults}
          />
          <div className="button-row">
            <ExerciseViewAgainButton run={run} />
            <ExerciseViewOpenPieceButton run={run} />
            <button
              type="button"
              className="button"
              onClick={() => dispatch(actions.exerciseDonePressed())}
            >
              Done
            </button>
          </div>
        </>
      );

    default:
      return null;
  }
}

function ExerciseViewResult({
  session,
  run,
  scores,
  patternResults,
}: {
  session: Session.Session;
  run: ExerciseRun.Run;
  scores: { notes: number; timing: number | undefined; flow: number };
  patternResults: readonly PatternResult[];
}) {
  return (
    <section className="exercise-result" aria-label="Result">
      <dl className="exercise-scores">
        <ExerciseViewScore
          label="Notes"
          className="exercise-score-notes"
          share={scores.notes}
        />
        <ExerciseViewScore
          label="Timing"
          className="exercise-score-timing"
          share={scores.timing}
        />
        <ExerciseViewScore
          label="Flow"
          className="exercise-score-flow"
          share={scores.flow}
        />
      </dl>
      <ul className="exercise-patterns">
        {patternResults.map((result) => (
          <ExerciseViewPatternOutcome key={result.patternId} result={result} />
        ))}
      </ul>
      <p className="exercise-source">{sourceLine(session, run)}</p>
    </section>
  );
}

function ExerciseViewScore({
  label,
  className,
  share,
}: {
  label: string;
  className: string;
  share: number | undefined;
}) {
  return (
    <div className="exercise-score">
      <dt>{label}</dt>
      <dd className={className}>{Format.percentOrDash(share)}</dd>
    </div>
  );
}

function ExerciseViewPatternOutcome({ result }: { result: PatternResult }) {
  const name = Pattern.byId(result.patternId)?.name ?? result.patternId;
  return <li>{`${name}: ${result.correct} of ${result.total}`}</li>;
}

function ExerciseViewResultButtons({ run }: { run: ExerciseRun.Run }) {
  const dispatch = useAppDispatch();
  const isCheck = run.kind === "LevelCheck" || run.kind === "Placement";
  return (
    <div className="button-row">
      <button
        type="button"
        className="button button-primary"
        onClick={() => dispatch(actions.exerciseNextPressed())}
      >
        Next
      </button>
      {isCheck ? null : (
        <>
          <ExerciseViewAgainButton run={run} />
          <button type="button" className="button" disabled title="Coming soon">
            Practice slowly
          </button>
          <ExerciseViewOpenPieceButton run={run} />
        </>
      )}
    </div>
  );
}

function ExerciseViewAgainButton({ run }: { run: ExerciseRun.Run }) {
  const dispatch = useAppDispatch();
  if (run.steps.length === 0) return null;
  return (
    <button
      type="button"
      className="button"
      onClick={() => dispatch(actions.exerciseAgainPressed())}
    >
      Again
    </button>
  );
}

function ExerciseViewOpenPieceButton({ run }: { run: ExerciseRun.Run }) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="button"
      onClick={() =>
        dispatch(actions.exerciseOpenPiecePressed(run.exercise.pieceId))
      }
    >
      Open piece
    </button>
  );
}

// VERDICT

function ExerciseViewVerdict({
  session,
  verdict,
}: {
  session: Session.Session;
  verdict: Verdict;
}) {
  const dispatch = useAppDispatch();
  return (
    <section className="exercise-verdict">
      <h1>
        {verdict.passed ? "Level check passed" : "Level check not passed yet"}
      </h1>
      <p>
        {verdict.passed
          ? `You are now at ${Level.name(session.data.sightReading?.level ?? Level.first)}.`
          : "You need 85% of the notes right and 85% in time on average. Keep reading at this level and try again."}
      </p>
      {verdict.fellShort.length === 0 ? null : (
        <div>
          <h2>Patterns to work on</h2>
          <ul>
            {verdict.fellShort.map((patternId) => (
              <li key={patternId}>
                {Pattern.byId(patternId)?.name ?? patternId}
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        className="button button-primary"
        onClick={() => dispatch(actions.exerciseDonePressed())}
      >
        Done
      </button>
    </section>
  );
}

function ExerciseViewPlaced({ level }: { level: number }) {
  const dispatch = useAppDispatch();
  return (
    <section className="exercise-verdict">
      <h1>{`You start at ${startingLevelName(level)}`}</h1>
      <p>{Level.description(level)}</p>
      <p>You can change your level at any time from the options.</p>
      <button
        type="button"
        className="button button-primary"
        onClick={() => dispatch(actions.exerciseDonePressed())}
      >
        Done
      </button>
    </section>
  );
}
