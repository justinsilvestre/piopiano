/** The month names above the columns of the practice calendar. */
import type { Day } from "#state/calendar.ts";
import * as Format from "#state/ui/format.ts";

/** For each week, the name of the month that starts in it, if one does. */
export function labels(
  weeks: readonly (readonly Day[])[],
): (string | undefined)[] {
  return weeks.map(monthStartingIn);
}

function monthStartingIn(week: readonly Day[]): string | undefined {
  const first = week.find(([, , day]) => day === 1);
  return first === undefined ? undefined : Format.monthName(first[1]);
}
