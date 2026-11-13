import type { Mark } from "#state/ui/standingMark.ts";
import type { Tally } from "#state/ui/standingTally.ts";
import { segmentClass } from "#state/ui/standingTally.ts";
import { StandingMark } from "#view/ui/StandingMark.tsx";

/** `wellLabel` names the best standing, as in "read well" or "played well". */
export function StandingTally({
  wellLabel,
  tally,
}: {
  wellLabel: string;
  tally: Tally;
}) {
  const parts = [
    ["Well", tally.well, wellLabel],
    ["WorkedOn", tally.workedOn, "being worked on"],
    ["ComingUp", tally.comingUp, "coming up"],
  ] as const satisfies readonly (readonly [Mark, number, string])[];
  return (
    <div className="standing-tally">
      <div className="standing-tally-bar" aria-hidden="true">
        {parts
          .filter(([, amount]) => amount > 0)
          .map(([mark, amount]) => (
            <span
              key={mark}
              className={`standing-tally-segment ${segmentClass(mark)}`}
              style={{ flexGrow: amount }}
            />
          ))}
      </div>
      <div className="standing-tally-counts">
        {parts.map(([mark, amount, label]) => (
          <StandingMark key={mark} mark={mark} label={`${amount} ${label}`} />
        ))}
      </div>
    </div>
  );
}
