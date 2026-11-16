import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief, Change } from "#state/harmonicAnalysis/belief.ts";
import type {
  Citation,
  Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  kindName,
  layerName,
  likelihoodWord,
} from "#state/harmonicAnalysis/wording.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  detailsOf,
  type Held,
  likelihoodCurve,
} from "#state/page/harmonicAnalysisDetails.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { EvidenceList } from "#view/page/HarmonicAnalysisChanges.tsx";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/** The chosen hypothesis: what it claims, what it rests on and competes with, and how likely it has been note by note. */
export function HarmonicAnalysisDetails({ model }: { model: Model }) {
  const analysis = analysisOf(model);
  const details = detailsOf(analysis, model.eventIndex, model.chosenId);
  if (details === undefined)
    return (
      <section className="analysis-panel analysis-details empty">
        <h2>A closer look</h2>
        <p className="analysis-empty">
          Step through the music one note at a time. Each new note can change
          how the notes before it are heard.
        </p>
        <p className="analysis-empty">
          Choose a bar under the score, or a change in the list, to see what it
          claims, what it rests on, and how likely it has been.
        </p>
        <p className="analysis-empty">
          Choose any underlined word to see what it means.
        </p>
      </section>
    );
  const { hypothesis, held } = details;
  return (
    // Keyed by the hypothesis so that a newly chosen one is shown from the top.
    <section key={hypothesis.id} className="analysis-panel analysis-details">
      <h2>
        <span className="analysis-change-layer">
          {layerName(hypothesis.layer)}
        </span>{" "}
        {hypothesis.label}
      </h2>
      <p className="analysis-claim">
        <TermText text={hypothesis.claim} />
      </p>
      {hypothesis.pattern !== undefined && (
        <PatternDefinition pattern={hypothesis.pattern} />
      )}
      {held === undefined ? (
        <p className="analysis-empty">
          Nothing heard so far has suggested this. Step forward to see it come
          up.
        </p>
      ) : (
        <HeldDetails
          analysis={analysis}
          held={held}
          eventIndex={model.eventIndex}
        />
      )}
    </section>
  );
}

/** What the textbooks call the pattern the hypothesis is an instance of, and where each says so. */
function PatternDefinition({ pattern }: { pattern: Pattern }) {
  return (
    <div className="analysis-definition">
      <p>
        <strong>{pattern.name}.</strong> {pattern.definition}{" "}
        <cite>{citationText(pattern.citation)}</cite>
      </p>
      {pattern.variants?.map((variant) => (
        <p key={variant.text}>
          {variant.text} <cite>{citationText(variant.citation)}</cite>
        </p>
      ))}
    </div>
  );
}

function citationText(citation: Citation): string {
  return `${citation.source}, p. ${citation.page}`;
}

function HeldDetails({
  analysis,
  held,
  eventIndex,
}: {
  analysis: Analysis;
  held: Held;
  eventIndex: number;
}) {
  return (
    <>
      <p className="analysis-standing">
        <span>{held.place}</span>
        <LikelihoodMeter likelihood={held.belief.likelihood} />
        <span>
          {likelihoodWord(held.belief.standing, held.belief.likelihood)}
        </span>
      </p>
      <LikelihoodChart
        analysis={analysis}
        hypothesisId={held.belief.hypothesis.id}
        eventIndex={eventIndex}
      />
      <Related title="Rests on" beliefs={held.restsOn} />
      <Related title="Competes with" beliefs={held.rivals} />
      <Related title="Ruled out by the notes" beliefs={held.ruledOut} />
      <Related title="Carries" beliefs={held.carries} />
      <h3>How it got here</h3>
      <ol className="analysis-history">
        {held.history.map((change) => (
          <HistoryItem
            key={`${change.eventIndex} ${change.revision.kind}`}
            analysis={analysis}
            change={change}
          />
        ))}
      </ol>
    </>
  );
}

/** How likely the hypothesis has been over the course of the passage, drawn up to the current note. */
function LikelihoodChart({
  analysis,
  hypothesisId,
  eventIndex,
}: {
  analysis: Analysis;
  hypothesisId: string;
  eventIndex: number;
}) {
  const width = analysis.events.length;
  const points = likelihoodCurve(analysis, hypothesisId, eventIndex);
  const path = points
    .map(([x, likelihood], index) =>
      index === 0 ? `M${x} ${1 - likelihood}` : `H${x} V${1 - likelihood}`,
    )
    .join(" ");
  return (
    <svg
      className="analysis-chart"
      viewBox={`0 -0.05 ${width} 1.1`}
      preserveAspectRatio="none"
      role="img"
      aria-label="How likely this reading has been over the passage so far"
    >
      <line className="analysis-chart-base" x1="0" y1="1" x2={width} y2="1" />
      <path className="analysis-chart-line" d={path} />
    </svg>
  );
}

function Related({
  title,
  beliefs,
}: {
  title: string;
  beliefs: readonly Belief[];
}) {
  const dispatch = useAppDispatch();
  if (beliefs.length === 0) return null;
  return (
    <div className="analysis-related">
      <h3>{title}</h3>
      <ul>
        {beliefs.map(({ hypothesis, likelihood }) => (
          <li key={hypothesis.id}>
            <button
              type="button"
              className="analysis-related-button"
              title={hypothesis.claim}
              onClick={() =>
                dispatch(
                  actions.harmonicAnalysisHypothesisChosen(hypothesis.id),
                )
              }
            >
              <span className="analysis-change-layer">
                {layerName(hypothesis.layer)}
              </span>{" "}
              <strong>{hypothesis.label}</strong>
              <LikelihoodMeter likelihood={likelihood} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HistoryItem({
  analysis,
  change,
}: {
  analysis: Analysis;
  change: Change;
}) {
  const dispatch = useAppDispatch();
  const onset = analysis.events[change.eventIndex]?.onset ?? 0;
  return (
    <li className="analysis-history-item">
      <button
        type="button"
        className="analysis-history-when"
        onClick={() =>
          dispatch(actions.harmonicAnalysisEventChosen(change.eventIndex))
        }
      >
        {Position.label(analysis, onset)}
      </button>
      <span
        className={`analysis-kind analysis-kind-${change.revision.kind.toLowerCase()}`}
      >
        {kindName(change.revision.kind)}
      </span>
      <EvidenceList evidence={change.revision.evidence} />
    </li>
  );
}
