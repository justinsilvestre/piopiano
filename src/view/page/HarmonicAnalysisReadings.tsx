import { actions } from "#state/app/appAction.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  type Choice,
  choiceGroups,
} from "#state/page/harmonicAnalysisReadings.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ExplainButton } from "#view/page/HarmonicAnalysisTerms.tsx";
import { SupportMeter } from "#view/ui/SupportMeter.tsx";

/**
 * The choice of what the timeline brings out: every reading considered so far, only those of the best-supported way of hearing the passage,
 * or those of another way of hearing it, named after the reading that sets it apart and gathered by the row that reading lies in,
 * followed by a button that explains the choice.
 */
export function HarmonicAnalysisReadings({ model }: { model: Model }) {
  const { general, rows } = choiceGroups(
    analysisOf(model),
    model.eventIndex,
    model.heardAs,
  );
  return (
    <fieldset className="analysis-readings">
      <legend className="analysis-readings-title">Readings to highlight</legend>
      <div className="analysis-readings-row">
        {general.map((choice) => (
          <ChoiceButton key={JSON.stringify(choice.heardAs)} choice={choice} />
        ))}
        <ExplainButton
          topic={{ kind: "ReadingsHelp" }}
          className="analysis-readings-help"
          label="What these choices mean"
        >
          ?
        </ExplainButton>
      </div>
      {rows.map(({ layer, choices }) => (
        <fieldset
          key={layer}
          className="analysis-readings-row analysis-readings-layer-row"
        >
          <legend className="analysis-readings-layer">
            With {layerName(layer).toLowerCase()}
          </legend>
          {choices.map((choice) => (
            <ChoiceButton
              key={JSON.stringify(choice.heardAs)}
              choice={choice}
            />
          ))}
        </fieldset>
      ))}
    </fieldset>
  );
}

function ChoiceButton({ choice }: { choice: Choice }) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="analysis-reading"
      title={choice.root?.hypothesis.claim}
      aria-pressed={choice.isChosen}
      onClick={() =>
        dispatch(actions.harmonicAnalysisReadingChosen(choice.heardAs))
      }
    >
      <ChoiceName choice={choice} />
    </button>
  );
}

function ChoiceName({ choice }: { choice: Choice }) {
  if (choice.heardAs.kind === "Everything") return "Every reading";
  if (choice.root === undefined) return "The best supported";
  const { hypothesis, support } = choice.root;
  return (
    <>
      <strong>{hypothesis.label}</strong>
      <span className="analysis-reading-place">{choice.place}</span>
      <SupportMeter support={support} />
    </>
  );
}
