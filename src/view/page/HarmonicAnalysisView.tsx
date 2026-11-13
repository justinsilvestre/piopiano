import { actions } from "#state/app/appAction.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import type { Model, Open, Subject } from "#state/page/harmonicAnalysis.ts";
import * as Route from "#state/route.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { HarmonicAnalysisChanges } from "#view/page/HarmonicAnalysisChanges.tsx";
import { HarmonicAnalysisDetails } from "#view/page/HarmonicAnalysisDetails.tsx";
import { ExplanationPopover } from "#view/page/HarmonicAnalysisExplanation.tsx";
import { HarmonicAnalysisReadings } from "#view/page/HarmonicAnalysisReadings.tsx";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { HarmonicAnalysisTimeline } from "#view/page/HarmonicAnalysisTimeline.tsx";

/** The harmonic analysis page: the score with the analysis beneath it, and what the current note changed beside the chosen reading. */
export function HarmonicAnalysisView({ model }: { model: Model }) {
  return (
    <main className="page page-analysis">
      <Header subject={model.subject} />
      {model.kind === "Loading" && (
        <p className="analysis-notice" role="status">
          Reading the notes…
        </p>
      )}
      {model.kind === "Unreadable" && (
        <p className="analysis-notice">
          The notes of this piece could not be read, so there is nothing to step
          through.
        </p>
      )}
      {model.kind === "Open" && <OpenAnalysis model={model} />}
    </main>
  );
}

function Header({ subject }: { subject: Subject }) {
  const { pieceId, composer, title, passage } = subject;
  const byline = [composer, title].filter((part) => part !== "").join(", ");
  return (
    <header className="analysis-header">
      {pieceId === undefined ? (
        <a className="button button-quiet analysis-back" href="/">
          ← Home
        </a>
      ) : (
        <a
          className="button button-quiet analysis-back"
          href={Route.toPath({ kind: "PieceRoute", value: pieceId })}
        >
          ← Back to the piece
        </a>
      )}
      <h1 className="analysis-title">Harmonic analysis</h1>
      <p className="analysis-byline">
        {byline}
        {passage === undefined ? null : ` · ${passage}`}
      </p>
    </header>
  );
}

/** An analysis with readings has the choice of readings and the two panels; one without says why its rows are missing. */
function OpenAnalysis({ model }: { model: Open }) {
  const hasReadings = model.analysis.hypotheses.length > 0;
  return (
    <>
      <Transport model={model} />
      {hasReadings ? (
        <HarmonicAnalysisReadings model={model} />
      ) : (
        <p className="analysis-notice">
          <strong>
            The app cannot work out readings from a piece’s notes yet.
          </strong>{" "}
          For now you can step through the music and hear each note. To see what
          readings look like, open{" "}
          <a
            href={Route.toPath({
              kind: "HarmonicAnalysisRoute",
              pieceId: undefined,
            })}
          >
            the prepared example
          </a>
          .
        </p>
      )}
      <HarmonicAnalysisTimeline model={model} />
      {hasReadings && (
        <div className="analysis-panels">
          <HarmonicAnalysisChanges model={model} />
          <HarmonicAnalysisDetails model={model} />
        </div>
      )}
      <ExplanationPopover explanation={model.explanation} />
    </>
  );
}

function Transport({ model }: { model: Open }) {
  const dispatch = useAppDispatch();
  const { analysis, eventIndex, playsNotes } = model;
  const lastEvent = analysis.events.length - 1;
  const event = analysis.events[eventIndex];
  return (
    <section className="analysis-transport" aria-label="Where you are">
      <div className="analysis-transport-buttons">
        <button
          type="button"
          className="button"
          disabled={eventIndex === 0}
          onClick={() => dispatch(actions.harmonicAnalysisEventChosen(0))}
        >
          Start
        </button>
        <button
          type="button"
          className="button"
          disabled={eventIndex === 0}
          onClick={() => dispatch(actions.harmonicAnalysisSteppedBack())}
        >
          ← Previous
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={eventIndex === lastEvent}
          onClick={() => dispatch(actions.harmonicAnalysisSteppedForward())}
        >
          Next →
        </button>
        <button
          type="button"
          className="button"
          disabled={eventIndex === lastEvent}
          onClick={() =>
            dispatch(actions.harmonicAnalysisEventChosen(lastEvent))
          }
        >
          End
        </button>
      </div>
      <label className="checkbox analysis-sound">
        <input
          type="checkbox"
          checked={playsNotes}
          onChange={(change) =>
            dispatch(actions.harmonicAnalysisSoundSet(change.target.checked))
          }
        />
        Play each note
      </label>
      <p className="analysis-position" aria-live="polite">
        <strong>{Position.label(analysis.measures, event?.onset ?? 0)}</strong>
        <span className="analysis-position-count">
          Note {eventIndex + 1} of {analysis.events.length}
        </span>
        <span className="analysis-heard">
          <TermText text={event?.heard ?? ""} />
        </span>
      </p>
    </section>
  );
}
