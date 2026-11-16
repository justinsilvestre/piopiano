import type { CSSProperties } from "react";
import {
  likelihoodChangeText,
  likelihoodTrend,
} from "#state/harmonicAnalysis/wording.ts";

/**
 * A small bar filled in proportion to how likely a reading is, from 0 to 1, which says so in words on hover and focus.
 * Given how likely the reading was before the current note as well, it draws the part the note added or took away.
 */
export function LikelihoodMeter({
  likelihood,
  before,
}: {
  likelihood: number;
  before?: number;
}) {
  const text = likelihoodChangeText(likelihood, before);
  const trend =
    before === undefined ? "Stayed" : likelihoodTrend(likelihood, before);
  const [low, high] =
    trend === "Stayed" || before === undefined
      ? [likelihood, likelihood]
      : [Math.min(likelihood, before), Math.max(likelihood, before)];
  return (
    // The empty title keeps a surrounding button's title from showing over the meter's own tooltip.
    <span
      className="likelihood-meter"
      role="img"
      aria-label={text}
      title=""
      style={{ "--low": low, "--high": high } as CSSProperties}
    >
      <span className="likelihood-meter-bar">
        <span className="likelihood-meter-fill" />
        {trend === "Rose" && <span className="likelihood-meter-gain" />}
        {trend === "Fell" && <span className="likelihood-meter-loss" />}
      </span>
      <span className="likelihood-meter-tip" aria-hidden="true">
        {text}
      </span>
    </span>
  );
}
