import type { Mark } from "#state/ui/standingMark.ts";
import { className } from "#state/ui/standingMark.ts";

export function StandingMark({ mark, label }: { mark: Mark; label: string }) {
  return (
    <span className={`standing-mark ${className(mark)}`}>
      <span className="standing-mark-symbol" aria-hidden="true" />
      {label}
    </span>
  );
}
