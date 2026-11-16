import { actions } from "#state/app/appAction.ts";
import { layerName, readingName } from "#state/harmonicAnalysis/wording.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  type Choice,
  choiceGroups,
} from "#state/page/harmonicAnalysisInterpretations.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ExplainButton } from "#view/page/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/**
 * The choice of what the timeline brings out: every hypothesis considered so far, only those of the most likely interpretation,
 * or those of another interpretation, named after the hypothesis that sets it apart and gathered by the row that hypothesis lies in,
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
        dispatch(actions.harmonicAnalysisInterpretationChosen(choice.heardAs))
      }
    >
      <ChoiceName choice={choice} />
    </button>
  );
}

function ChoiceName({ choice }: { choice: Choice }) {
  if (choice.heardAs.kind === "Everything") return "Every reading";
  if (choice.root === undefined) return "The most likely";
  const { hypothesis, likelihood } = choice.root;
  return (
    <>
      <strong>{readingName(hypothesis)}</strong>
      <span className="analysis-reading-place">{choice.place}</span>
      <LikelihoodMeter likelihood={likelihood} />
    </>
  );
}
