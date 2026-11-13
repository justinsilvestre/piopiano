import type { CSSProperties } from "react";

/**
 * A small bar filled in proportion to a hypothesis's support, from 0 to 1.
 * Given the support before a change as well, it marks where the bar stood.
 */
export function SupportMeter({
  support,
  before,
}: {
  support: number;
  before?: number;
}) {
  return (
    <span
      className="support-meter"
      role="img"
      aria-label={`Support ${Math.round(support * 100)} out of 100${before === undefined ? "" : `, from ${Math.round(before * 100)}`}`}
      style={{ "--support": support, "--before": before } as CSSProperties}
    >
      <span className="support-meter-fill" />
      {before !== undefined && <span className="support-meter-before" />}
    </span>
  );
}
