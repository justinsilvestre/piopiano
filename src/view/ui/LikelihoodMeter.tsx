import type { CSSProperties } from "react";

/**
 * A small bar filled in proportion to how likely a hypothesis is, from 0 to 1.
 * Given the likelihood before a change as well, it marks where the bar stood.
 */
export function LikelihoodMeter({
  likelihood,
  before,
}: {
  likelihood: number;
  before?: number;
}) {
  return (
    <span
      className="likelihood-meter"
      role="img"
      aria-label={`Likelihood ${Math.round(likelihood * 100)} out of 100${before === undefined ? "" : `, from ${Math.round(before * 100)}`}`}
      style={
        { "--likelihood": likelihood, "--before": before } as CSSProperties
      }
    >
      <span className="likelihood-meter-fill" />
      {before !== undefined && <span className="likelihood-meter-before" />}
    </span>
  );
}
