import { actions } from "#state/app/appAction.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import { analysis, type Model } from "#state/page/harmonicAnalysis.ts";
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
      <header className="analysis-header">
        <a className="button button-quiet analysis-back" href="/">
          ← Home
        </a>
        <h1 className="analysis-title">Harmonic analysis</h1>
        <p className="analysis-byline">
          {analysis.composer}, {analysis.title} · {analysis.excerpt}
        </p>
      </header>
      <Transport eventIndex={model.eventIndex} playsNotes={model.playsNotes} />
      <HarmonicAnalysisReadings model={model} />
      <HarmonicAnalysisTimeline model={model} />
      <div className="analysis-panels">
        <HarmonicAnalysisChanges model={model} />
        <HarmonicAnalysisDetails model={model} />
      </div>
      <ExplanationPopover explanation={model.explanation} />
    </main>
  );
}

function Transport({
  eventIndex,
  playsNotes,
}: {
  eventIndex: number;
  playsNotes: boolean;
}) {
  const dispatch = useAppDispatch();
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
          onChange={(event) =>
            dispatch(actions.harmonicAnalysisSoundSet(event.target.checked))
          }
        />
        Play each note
      </label>
      <p className="analysis-position" aria-live="polite">
        <strong>{Position.label(analysis, event?.onset ?? 0)}</strong>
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
