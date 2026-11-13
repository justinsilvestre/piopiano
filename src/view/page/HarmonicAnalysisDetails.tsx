import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief, Change } from "#state/harmonicAnalysis/belief.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  kindName,
  layerName,
  supportWord,
} from "#state/harmonicAnalysis/wording.ts";
import type { Open } from "#state/page/harmonicAnalysis.ts";
import {
  chartRange,
  detailsOf,
  type Held,
  supportCurve,
} from "#state/page/harmonicAnalysisDetails.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { EvidenceList } from "#view/page/HarmonicAnalysisChanges.tsx";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { SupportMeter } from "#view/ui/SupportMeter.tsx";

/** The chosen reading: what it claims, what it rests on and competes with, and how its support has changed note by note. */
export function HarmonicAnalysisDetails({ model }: { model: Open }) {
  const { analysis } = model;
  const details = detailsOf(analysis, model.eventIndex, model.chosenId);
  if (details === undefined)
    return (
      <section className="analysis-panel analysis-details">
        <h2>A closer look</h2>
        <p className="analysis-empty">
          Step through the music one note at a time. Each new note can change
          how the notes before it are heard.
        </p>
        <p className="analysis-empty">
          Choose a bar under the score, or a change in the list, to see what it
          claims, what it rests on, and how its support has changed.
        </p>
        <p className="analysis-empty">
          Choose any underlined word to see what it means.
        </p>
      </section>
    );
  const { hypothesis, held } = details;
  return (
    <section className="analysis-panel analysis-details">
      <h2>
        <span className="analysis-change-layer">
          {layerName(hypothesis.layer)}
        </span>{" "}
        {hypothesis.label}
      </h2>
      <p className="analysis-claim">
        <TermText text={hypothesis.claim} />
      </p>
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
        <SupportMeter support={held.belief.support} />
        <span>{supportWord(held.belief.support)}</span>
      </p>
      <SupportChart
        range={chartRange(analysis, held.history, eventIndex)}
        history={held.history}
        eventIndex={eventIndex}
      />
      <Related title="Rests on" beliefs={held.restsOn} />
      <Related title="Competes with" beliefs={held.rivals} />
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

/** The support from the first to the last event of a range, drawn up to the current note. */
function SupportChart({
  range: [first, end],
  history,
  eventIndex,
}: {
  range: readonly [number, number];
  history: readonly Change[];
  eventIndex: number;
}) {
  const points = supportCurve(history, eventIndex);
  const path = points
    .map(([x, support], index) =>
      index === 0 ? `M${x} ${1 - support}` : `H${x} V${1 - support}`,
    )
    .join(" ");
  return (
    <svg
      className="analysis-chart"
      viewBox={`${first} -0.05 ${end - first} 1.1`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Support over the course of the music so far"
    >
      <line className="analysis-chart-base" x1={first} y1="1" x2={end} y2="1" />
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
        {beliefs.map(({ hypothesis, support }) => (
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
              <SupportMeter support={support} />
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
        {Position.label(analysis.measures, onset)}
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
