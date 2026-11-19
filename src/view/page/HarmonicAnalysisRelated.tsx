import { actions } from "#state/app/appAction.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { labelShown, layerName } from "#state/harmonicAnalysis/wording.ts";
import { fewFirst } from "#state/page/harmonicAnalysisRelated.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/**
 * Readings related to the one in the closer look, under a heading: the first few, and the rest behind a line that opens them.
 * Choosing a reading gives the closer look to it.
 */
export function Related({
  title,
  beliefs,
  named,
}: {
  title: string;
  beliefs: readonly Belief[];
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  if (beliefs.length === 0) return null;
  const { few, rest } = fewFirst(beliefs);
  const items = (listed: readonly Belief[]) =>
    listed.map((belief) => (
      <RelatedItem
        key={belief.hypothesis.id}
        hypothesis={named(belief.hypothesis)}
        likelihood={belief.likelihood}
      />
    ));
  return (
    <div className="analysis-related">
      <h3>{title}</h3>
      <ul>{items(few)}</ul>
      {rest.length > 0 && (
        <details className="analysis-related-rest">
          <summary>Show {rest.length} more</summary>
          <ul>{items(rest)}</ul>
        </details>
      )}
    </div>
  );
}

function RelatedItem({
  hypothesis,
  likelihood,
}: {
  hypothesis: Hypothesis;
  likelihood: number;
}) {
  const dispatch = useAppDispatch();
  return (
    <li>
      <button
        type="button"
        className="analysis-related-button"
        title={hypothesis.claim}
        onClick={() =>
          dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
        }
      >
        <span className="analysis-change-layer">
          {layerName(hypothesis.layer)}
        </span>{" "}
        <strong>{labelShown(hypothesis)}</strong>
        <LikelihoodMeter likelihood={likelihood} />
      </button>
    </li>
  );
}
