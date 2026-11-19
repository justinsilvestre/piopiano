import { actions } from "#state/app/appAction.ts";
import type { ScoreInfo } from "#state/page/piece.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import type { Model, Verdict } from "#state/page/scalesExercise.ts";
import type { Phase, Run } from "#state/page/scalesExerciseRun.ts";
import { noteColoring, tempoBpm } from "#state/page/scalesExerciseRun.ts";
import type { Marks } from "#state/play/engine.ts";
import * as Item from "#state/scales/item.ts";
import * as Level from "#state/scales/level.ts";
import type { Request } from "#state/scales/request.ts";
import * as Requirements from "#state/scales/requirements.ts";
import type * as NoteColoring from "#state/score/noteColoring.ts";
import type { Session } from "#state/session.ts";
import { percentOrDash } from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";
import { InputCheck } from "#view/ui/InputCheck.tsx";

/** Notation is drawn larger than in the score view, as on the sight-reading exercise screen. */
const zoomPercent = 130;

/** The view of the scales exercise screen: a one-line header, what to play, the score once it has been played, and the result. */
export function ScalesExerciseView({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  return (
    <main className="page page-exercise page-scales-exercise">
      <Contents session={session} model={model} />
    </main>
  );
}

function Contents({ session, model }: { session: Session; model: Model }) {
  const dispatch = useAppDispatch();
  if (model.verdict !== undefined)
    return <VerdictView session={session} verdict={model.verdict} />;
  if (model.run !== undefined)
    return (
      <>
        <Header model={model} run={model.run} />
        <NoticeLine notice={model.notice} />
        <PhaseControls run={model.run} />
        <Notation
          model={model}
          run={model.run}
          noteColoring={noteColoring(
            session.data.settings.noteColors,
            model.run,
          )}
        />
        <Results model={model} run={model.run} />
      </>
    );
  return (
    <>
      <NoticeLine notice={model.notice} />
      <p className="empty-state">{emptyMessage(session, model.request)}</p>
      <button
        type="button"
        className="button"
        onClick={() => dispatch(actions.scalesExerciseDonePressed())}
      >
        Back to scales
      </button>
    </>
  );
}

function emptyMessage(session: Session, request: Request): string {
  if (session.data.scales === undefined) return "Choose a scales level first.";
  if (request.kind === "LevelCheck") return "This level has nothing to check.";
  return "This scale or arpeggio could not be found.";
}

function NoticeLine({ notice }: { notice: string | undefined }) {
  if (notice === undefined) return null;
  return (
    <p className="exercise-notice" role="status">
      {notice}
    </p>
  );
}

// HEADER

function Header({ model, run }: { model: Model; run: Run }) {
  const dispatch = useAppDispatch();
  return (
    <header className="exercise-header" data-sticky-header="">
      <p className="exercise-header-text">{headerParts(model).join(" · ")}</p>
      {run.phase.kind === "Playing" ? (
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch(actions.scalesExerciseStopPressed())}
        >
          Stop
        </button>
      ) : (
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch(actions.scalesExerciseDonePressed())}
        >
          {leaveText(model.request)}
        </button>
      )}
    </header>
  );
}

/** A practice sitting is stopped rather than left, since it is a series of runs. */
function leaveText(request: Request): string {
  return request.kind === "Practice" ? "Stop" : "Leave";
}

function headerParts(model: Model): string[] {
  const position =
    model.total > 1
      ? [`${runPrefix(model.request)}${model.position} of ${model.total}`]
      : [];
  return [...position, requestText(model.request), Level.name(model.level)];
}

function runPrefix(request: Request): string {
  return request.kind === "Practice" ? "Run " : "";
}

function requestText(request: Request): string {
  return request.kind === "LevelCheck" ? "Scales level check" : "From memory";
}

// PHASES

function PhaseControls({ run }: { run: Run }) {
  switch (run.phase.kind) {
    case "Rendering":
      return <p className="loading">Preparing the exercise…</p>;
    case "Ready":
      return <ReadyCard run={run} heard={run.phase.heard} />;
    case "Playing":
      return (
        <p className="exercise-status" aria-live="polite">
          {PiecePlay.countingIn(run.phase.value) ? "Count-in…" : "Playing"}
        </p>
      );
    case "Finished":
      return null;
  }
}

/** What to play, without its notation, the button that starts the count-in, and a check that the keyboard is heard. */
function ReadyCard({ run, heard }: { run: Run; heard: number | undefined }) {
  const dispatch = useAppDispatch();
  return (
    <div className="pattern-card exercise-introduction">
      <h2>{Item.name(run.item)}</h2>
      <p>
        {[
          handsText(run.item.hands),
          rangeText(run.item.range),
          tempoText(run),
        ].join(" · ")}
      </p>
      <p>
        Play it from memory, up and back down, in time with the click. A measure
        of clicks counts you in.
      </p>
      <div className="button-row">
        <button
          type="button"
          className="button button-primary"
          onClick={() => dispatch(actions.scalesExerciseStartPressed())}
        >
          Start
        </button>
        <InputCheck heard={heard} />
      </div>
    </div>
  );
}

function handsText(hands: Item.Hands): string {
  switch (hands.kind) {
    case "OneHand":
      return hands.value === "RightHand" ? "Right hand" : "Left hand";
    case "Together":
      return hands.motion === "Similar"
        ? "Hands together"
        : "Hands together, in contrary motion";
  }
}

function rangeText(range: Item.Range): string {
  if (range.kind === "Fifth") return "Over a fifth";
  switch (range.value) {
    case 1:
      return "One octave";
    case 2:
      return "Two octaves";
    case 3:
      return "Three octaves";
    case 4:
      return "Four octaves";
    default:
      return `${range.value} octaves`;
  }
}

/**
 * The click's speed, with a quarter-note beat up to Level 4 and a half-note beat from Level 5.
 * The beat is named in words, since common fonts lack the half-note symbol.
 */
function tempoText(run: Run): string {
  const beat = run.level <= 4 ? "Quarter note" : "Half note";
  return `${beat} = ${tempoBpm(run)}`;
}

// NOTATION

/**
 * The item's score, mounted from the start so that it reports its steps, but kept invisible until the run is finished, since the item is played from memory.
 * While hidden it takes no height, so that the page cannot be scrolled to an empty area.
 * It is keyed by the item's position, so that each item gets a fresh score.
 */
function Notation({
  model,
  run,
  noteColoring,
}: {
  model: Model;
  run: Run;
  noteColoring: NoteColoring.NoteColoring | undefined;
}) {
  const dispatch = useAppDispatch();
  const isShown = run.phase.kind === "Finished";
  return (
    <div
      className="score-area exercise-score"
      style={{
        visibility: isShown ? "visible" : "hidden",
        height: isShown ? "auto" : "0",
        overflow: isShown ? "visible" : "hidden",
      }}
      aria-hidden={isShown ? "false" : "true"}
    >
      <ScoreSheet
        key={model.position}
        properties={{
          xml: run.musicXml,
          marks: encodeMarks(run.phase),
          noteColoring,
        }}
        attributes={{
          zoom: String(zoomPercent),
          "cursor-index": String(cursorOf(run.phase)),
          "cursor-state": "idle",
        }}
        events={{
          "score-loaded": (event) => {
            const { steps } = event.detail as ScoreInfo;
            dispatch(actions.scalesExerciseScoreLoaded(steps));
          },
          "score-error": () => dispatch(actions.scalesExerciseScoreFailed()),
        }}
      />
    </div>
  );
}

/**
 * The step the hidden cursor is at. It follows the playback, so that the score sheet learns where every step's note heads are,
 * and stays on the last step reached once the run is finished, where the marks of that step belong.
 * Its state stays idle, so that it never scrolls the page.
 */
function cursorOf(phase: Phase): number {
  switch (phase.kind) {
    case "Playing":
      return PiecePlay.cursorIndex(phase.value) ?? 0;
    case "Finished":
      return PiecePlay.cursorIndex(phase.play) ?? 0;
    default:
      return 0;
  }
}

function encodeMarks(phase: Phase): unknown {
  if (phase.kind === "Finished")
    return encodeStepMarks(
      PiecePlay.marks(phase.play),
      PiecePlay.earlierMarks(phase.play),
    );
  return encodeStepMarks({ correct: [], wrong: [], missed: [] }, []);
}

function encodeStepMarks(
  current: Marks,
  earlier: readonly PiecePlay.EarlierMarks[],
): unknown {
  return {
    ...stepMarksFields(current),
    earlier: earlier.map((each) => ({
      index: each.index,
      ...stepMarksFields(each.marks),
    })),
  };
}

function stepMarksFields(marks: Marks) {
  return {
    correct: marks.correct,
    wrong: marks.wrong,
    missed: marks.missed,
  };
}

// RESULT

function Results({ model, run }: { model: Model; run: Run }) {
  if (run.phase.kind !== "Finished") return null;
  const { summary } = run.phase;
  return (
    <>
      <section className="exercise-result" aria-label="Result">
        <dl className="exercise-scores">
          <Score
            label="Notes"
            className="exercise-score-notes"
            share={summary.notes}
          />
          <Score
            label="Timing"
            className="exercise-score-timing"
            share={summary.timing}
          />
        </dl>
      </section>
      <ResultButtons model={model} run={run} />
    </>
  );
}

function Score({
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
      <dd className={className}>{percentOrDash(share)}</dd>
    </div>
  );
}

/**
 * Going on, and outside a level check, playing it again or practicing it with its score.
 * A practice sitting offers one more run only after its last run, and starts each further run's count-in straight away.
 */
function ResultButtons({ model, run }: { model: Model; run: Run }) {
  return (
    <>
      {model.request.kind === "Practice" ? (
        <p className="exercise-next-hint">
          The count-in begins as soon as you start the next run.
        </p>
      ) : null}
      <ResultButtonRow model={model} run={run} />
    </>
  );
}

function ResultButtonRow({ model, run }: { model: Model; run: Run }) {
  const dispatch = useAppDispatch();
  const isLastRun = model.upcoming.length === 0;
  return (
    <div className="button-row">
      <button
        type="button"
        className="button button-primary"
        onClick={() => dispatch(actions.scalesExerciseNextPressed())}
      >
        {nextText(model)}
      </button>
      {model.request.kind === "LevelCheck" ? null : (
        <>
          {model.request.kind === "Practice" ? (
            isLastRun ? (
              <button
                type="button"
                className="button"
                onClick={() =>
                  dispatch(actions.scalesExerciseOnceMorePressed())
                }
              >
                Start one more run
              </button>
            ) : null
          ) : (
            <button
              type="button"
              className="button"
              onClick={() => dispatch(actions.scalesExerciseAgainPressed())}
            >
              Go again
            </button>
          )}
          <button
            type="button"
            className="button"
            onClick={() =>
              dispatch(actions.scalesExerciseOpenItemPressed(Item.id(run.item)))
            }
          >
            Practice with the score
          </button>
        </>
      )}
    </div>
  );
}

function nextText(model: Model): string {
  if (model.upcoming.length > 0)
    return model.request.kind === "Practice"
      ? `Start run ${model.position + 1}`
      : "Next";
  return model.request.kind === "LevelCheck" ? "See the result" : "Done";
}

// VERDICT

function VerdictView({
  session,
  verdict,
}: {
  session: Session;
  verdict: Verdict;
}) {
  if (verdict.passed)
    return (
      <section className="exercise-verdict">
        <h1>Scales level check passed</h1>
        <p>
          {`Your scales level is now ${Level.name(session.data.scales?.level ?? 0)}.`}
        </p>
        <DoneButton />
      </section>
    );
  return (
    <section className="exercise-verdict">
      <h1>Scales level check not passed yet</h1>
      <p>
        Practice these from Home or the scales page, and take the check again
        once every scale and arpeggio of your level is played well again.
      </p>
      {verdict.fellShort.length === 0 ? null : (
        <div>
          <h2>Fell short</h2>
          <ul>
            {verdict.fellShort.map((itemId) => (
              <li key={itemId}>{itemName(itemId)}</li>
            ))}
          </ul>
        </div>
      )}
      <DoneButton />
    </section>
  );
}

function DoneButton() {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="button button-primary"
      onClick={() => dispatch(actions.scalesExerciseDonePressed())}
    >
      Done
    </button>
  );
}

/** The name of the item with the given id, or the id itself when no level asks for it. */
function itemName(itemId: string): string {
  const item = Requirements.find(itemId);
  return item === undefined ? itemId : Item.name(item);
}
