import { actions } from "#state/app/appAction.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { labelShown } from "#state/harmonicAnalysis/wording.ts";
import type { Beginning } from "#state/page/harmonicAnalysis/beginnings.ts";
import { readingKindName } from "#state/page/harmonicAnalysis/chordRelations.ts";
import { fewFirst } from "#state/page/harmonicAnalysis/related.ts";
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
          {readingKindName(hypothesis)}
        </span>{" "}
        <strong>{labelShown(hypothesis)}</strong>
        <LikelihoodMeter likelihood={likelihood} />
      </button>
    </li>
  );
}

/**
 * The other places where a group or phrase may begin, under the heading "May also begin at", each with how likely it is.
 * Choosing one gives the closer look to the reading from that beginning.
 */
export function Beginnings({
  beginnings,
}: {
  beginnings: readonly Beginning[];
}) {
  const dispatch = useAppDispatch();
  if (beginnings.length === 0) return null;
  return (
    <div className="analysis-related analysis-beginnings">
      <h3>May also begin at</h3>
      <ul>
        {beginnings.map(({ belief, place, word }) => (
          <li key={belief.hypothesis.id}>
            <button
              type="button"
              className="analysis-related-button"
              onClick={() =>
                dispatch(
                  actions.harmonicAnalysisHypothesisChosen(
                    belief.hypothesis.id,
                  ),
                )
              }
            >
              <strong>{place}</strong> {word}
              <LikelihoodMeter likelihood={belief.likelihood} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
