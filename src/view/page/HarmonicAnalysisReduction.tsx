import { useMemo } from "react";
import type { Model } from "#state/page/harmonicAnalysis.ts";
import { reductionShown } from "#state/page/harmonicAnalysisReduction.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";
import { TermButton } from "#view/page/HarmonicAnalysisTerms.tsx";

/** The textural reduction of the music heard so far, as the highlighted way of hearing it hears it. */
export function HarmonicAnalysisReduction({ model }: { model: Model }) {
  const { source, eventIndex, heardAs } = model;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the reduction depends only on these parts of the model.
  const xml = useMemo(
    () => reductionShown(model),
    [source, eventIndex, heardAs],
  );
  if (xml === undefined) return null;
  return (
    <section className="analysis-reduction" aria-label="Reduction">
      <h2 className="analysis-reduction-title">
        <TermButton term="TexturalReduction" className="analysis-lane-name">
          Reduction
        </TermButton>
      </h2>
      <div className="analysis-reduction-score">
        <ScoreSheet
          properties={{ xml }}
          attributes={{ "single-line": "", zoom: "70" }}
        />
      </div>
    </section>
  );
}
