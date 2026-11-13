import { actions } from "#state/app/appAction.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import { analysis, type Model } from "#state/page/harmonicAnalysis.ts";
import { type Choice, choices } from "#state/page/harmonicAnalysisReadings.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { SupportMeter } from "#view/ui/SupportMeter.tsx";

/**
 * The choice of what the timeline brings out: every reading considered so far, only those of the best-supported way of hearing the passage,
 * or those of another way of hearing it, named after the reading that sets it apart.
 */
export function HarmonicAnalysisReadings({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    <fieldset className="analysis-readings">
      <legend className="analysis-readings-title">Show</legend>
      {choices(analysis, model.eventIndex, model.heardAs).map((choice) => (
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
      ))}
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
