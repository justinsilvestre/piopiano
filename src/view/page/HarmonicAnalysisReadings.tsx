import { actions } from "#state/app/appAction.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import type { Open } from "#state/page/harmonicAnalysis.ts";
import { type Choice, choices } from "#state/page/harmonicAnalysisReadings.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ExplainButton } from "#view/page/HarmonicAnalysisTerms.tsx";
import { SupportMeter } from "#view/ui/SupportMeter.tsx";

/**
 * The choice of what the timeline brings out: every reading considered so far, only those of the best-supported way of hearing the music,
 * or those of another way of hearing what is still open to question, named after the reading that sets it apart,
 * followed by a button that explains the choice.
 */
export function HarmonicAnalysisReadings({ model }: { model: Open }) {
  const dispatch = useAppDispatch();
  return (
    <fieldset className="analysis-readings">
      <legend className="analysis-readings-title">Readings to highlight</legend>
      {choices(model.analysis, model.eventIndex, model.heardAs).map(
        (choice) => (
          <button
            type="button"
            key={JSON.stringify(choice.heardAs)}
            className="analysis-reading"
            title={choice.root?.hypothesis.claim}
            aria-pressed={choice.isChosen}
            onClick={() =>
              dispatch(actions.harmonicAnalysisReadingChosen(choice.heardAs))
            }
          >
            <ChoiceName choice={choice} />
          </button>
        ),
      )}
      <ExplainButton
        topic={{ kind: "ReadingsHelp" }}
        className="analysis-readings-help"
        label="What these choices mean"
      >
        ?
      </ExplainButton>
    </fieldset>
  );
}

function ChoiceName({ choice }: { choice: Choice }) {
  if (choice.heardAs.kind === "Everything") return "Every reading";
  if (choice.root === undefined) return "The best supported";
  const { hypothesis, support } = choice.root;
  return (
    <>
      <span>With</span>
      <span className="analysis-change-layer">
        {layerName(hypothesis.layer)}
      </span>
      <strong>{hypothesis.label}</strong>
      <span className="analysis-reading-place">{choice.place}</span>
      <SupportMeter support={support} />
    </>
  );
}
