import { useEffect } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  analysisOf,
  type Model,
  type Source,
} from "#state/page/harmonicAnalysis.ts";
import { prepareEvent } from "#state/page/harmonicAnalysisPreparation.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { HarmonicAnalysisChanges } from "#view/page/HarmonicAnalysisChanges.tsx";
import { HarmonicAnalysisDetails } from "#view/page/HarmonicAnalysisDetails.tsx";
import { ExplanationPopover } from "#view/page/HarmonicAnalysisExplanation.tsx";
import { HarmonicAnalysisReadings } from "#view/page/HarmonicAnalysisReadings.tsx";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { HarmonicAnalysisTimeline } from "#view/page/HarmonicAnalysisTimeline.tsx";

/** The harmonic analysis page: the score with the analysis beneath it, and beside them what the current note changed and the chosen hypothesis. */
export function HarmonicAnalysisView({ model }: { model: Model }) {
  const analysis = analysisOf(model);
  usePreparedNextEvent(analysis, model.eventIndex);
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
        <SourceChoice source={model.source} />
      </header>
      <Transport
        analysis={analysis}
        eventIndex={model.eventIndex}
        playsNotes={model.playsNotes}
        showsWholePassage={model.passageZoom !== undefined}
      />
      <HarmonicAnalysisReadings model={model} />
      <div className="analysis-workspace">
        <HarmonicAnalysisTimeline model={model} />
        <div className="analysis-panels">
          <HarmonicAnalysisChanges model={model} />
          <HarmonicAnalysisDetails model={model} />
        </div>
      </div>
      <ExplanationPopover explanation={model.explanation} />
    </main>
  );
}

/**
 * Works out what the next event shows while the page is idle, since a step forward is the likeliest next move
 * and working it out can take longer than a step should.
 */
function usePreparedNextEvent(analysis: Analysis, eventIndex: number) {
  useEffect(() => {
    const timer = setTimeout(() => prepareEvent(analysis, eventIndex + 1), 0);
    return () => clearTimeout(timer);
  }, [analysis, eventIndex]);
}

const SOURCE_NAMES: Readonly<Record<Source, string>> = {
  HandWritten: "Written by hand",
  Engine: "Worked out by the app",
};

/** The choice between the analysis written by hand and the one the app works out from the notes. */
function SourceChoice({ source }: { source: Source }) {
  const dispatch = useAppDispatch();
  return (
    <fieldset className="analysis-source">
      <legend className="analysis-source-title">Analysis</legend>
      {(["HandWritten", "Engine"] as const).map((option) => (
        <button
          type="button"
          key={option}
          className="analysis-reading"
          aria-pressed={option === source}
          onClick={() => dispatch(actions.harmonicAnalysisSourceChosen(option))}
        >
          {SOURCE_NAMES[option]}
        </button>
      ))}
    </fieldset>
  );
}

function Transport({
  analysis,
  eventIndex,
  playsNotes,
  showsWholePassage,
}: {
  analysis: Analysis;
  eventIndex: number;
  playsNotes: boolean;
  showsWholePassage: boolean;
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
      <label className="checkbox analysis-whole-passage">
        <input
          type="checkbox"
          checked={showsWholePassage}
          onChange={(event) =>
            dispatch(
              actions.harmonicAnalysisWholePassageSet(
                event.target.checked,
                scoreBoxWidth(),
              ),
            )
          }
        />
        Show the whole passage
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

/** The width in pixels of the box the score scrolls in, or 0 when it is not on the page. */
function scoreBoxWidth(): number {
  return document.querySelector("[data-score-scroller]")?.clientWidth ?? 0;
}
