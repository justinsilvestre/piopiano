import type { Progress } from "#state/page/preparing.ts";
import * as Format from "#state/ui/format.ts";

/** The dialog shown while the user's own pieces are prepared. */
export function Preparing({ progress }: { progress: Progress }) {
  const { current, left } = progress;
  return (
    <div className="preparing-backdrop">
      <div
        className="preparing"
        role="dialog"
        aria-modal="true"
        aria-labelledby="preparing-heading"
      >
        <h2 id="preparing-heading">Preparing your pieces</h2>
        <p>{current}</p>
        <progress aria-label="Preparing" />
        <p className="preparing-note">
          {`${Format.quantity(left, "piece", "pieces")} left`}
        </p>
      </div>
    </div>
  );
}
