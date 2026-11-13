import clsx from "clsx";
import { equals } from "#core/equals.ts";
import type { Day } from "#state/calendar.ts";
import * as Calendar from "#state/calendar.ts";
import {
  currentText,
  keepGoingText,
  kindClass,
  todayClass,
  weekCount,
} from "#state/page/homeCalendar.ts";
import * as CalendarDay from "#state/page/homeCalendarDay.ts";
import * as Months from "#state/page/homeCalendarMonths.ts";
import * as PracticeDays from "#state/progress/practiceDays.ts";
import * as Session from "#state/session.ts";
import * as Format from "#state/ui/format.ts";

const weekdayLabels = [
  ["monday", "M"],
  ["tuesday", ""],
  ["wednesday", "W"],
  ["thursday", ""],
  ["friday", "F"],
  ["saturday", ""],
  ["sunday", ""],
] as const;

/** The practice calendar and streak in the side column of Home. It is absent until the first day of practice. */
export function HomeCalendar({ session }: { session: Session.Session }) {
  const practiceDays = Session.practiceDays(session);
  if (!PracticeDays.hasAny(practiceDays)) return null;
  return (
    <Panel
      today={Calendar.dayKey(session.zone, session.now)}
      practiceDays={practiceDays}
    />
  );
}

function Panel({
  today,
  practiceDays,
}: {
  today: Day;
  practiceDays: PracticeDays.PracticeDays;
}) {
  const streak = PracticeDays.streak(today, practiceDays);
  return (
    <section className="home-calendar">
      <div className="home-calendar-body">
        <Heading streak={streak} />
        <Grid today={today} practiceDays={practiceDays} />
        <Legend />
        <Footer streak={streak} />
      </div>
    </section>
  );
}

function Heading({
  streak,
}: {
  streak: Readonly<{ current: number; best: number }>;
}) {
  return (
    <div className="home-calendar-heading">
      <h2 className="home-calendar-streak">{currentText(streak.current)}</h2>
      <span className="home-calendar-best">
        {`Best: ${Format.quantity(streak.best, "day", "days")}`}
      </span>
    </div>
  );
}

function Footer({
  streak,
}: {
  streak: Readonly<{ current: number; practicedToday: boolean }>;
}) {
  return (
    <div className="home-calendar-footer">
      <span className="home-calendar-span-wide">{`Last ${weekCount} weeks`}</span>
      <span className="home-calendar-span-narrow">Recent weeks</span>
      <span>{keepGoingText(streak)}</span>
    </div>
  );
}

function Grid({
  today,
  practiceDays,
}: {
  today: Day;
  practiceDays: PracticeDays.PracticeDays;
}) {
  const weeks = Calendar.weeks(weekCount, today);
  const monthLabels = Months.labels(weeks);
  return (
    // biome-ignore lint/a11y/useSemanticElements: the grid is a group of squares, not form controls
    <div
      className="home-calendar-grid"
      role="group"
      aria-label="Days practiced in recent weeks"
    >
      <WeekdayLabels />
      {weeks.map((days, index) => (
        <Week
          key={PracticeDays.dayId(days[0] as Day)}
          today={today}
          practiceDays={practiceDays}
          monthLabel={monthLabels[index]}
          days={days}
        />
      ))}
    </div>
  );
}

function WeekdayLabels() {
  return (
    <div className="home-calendar-weekdays" aria-hidden="true">
      <span />
      {weekdayLabels.map(([name, label]) => (
        <span key={name}>{label}</span>
      ))}
    </div>
  );
}

function Week({
  today,
  practiceDays,
  monthLabel,
  days,
}: {
  today: Day;
  practiceDays: PracticeDays.PracticeDays;
  monthLabel: string | undefined;
  days: readonly Day[];
}) {
  return (
    <div className="home-calendar-week">
      <span className="home-calendar-month" aria-hidden="true">
        {monthLabel ?? ""}
      </span>
      {days.map((day) => (
        <Square
          key={PracticeDays.dayId(day)}
          today={today}
          practiceDays={practiceDays}
          day={day}
        />
      ))}
    </div>
  );
}

function Square({
  today,
  practiceDays,
  day,
}: {
  today: Day;
  practiceDays: PracticeDays.PracticeDays;
  day: Day;
}) {
  if (Calendar.dayNumber(day) > Calendar.dayNumber(today))
    return (
      <span
        className="home-calendar-day home-calendar-day-future"
        aria-hidden="true"
      />
    );
  const kind = CalendarDay.kindOf(day, practiceDays);
  const text = CalendarDay.description(day, kind);
  return (
    <span
      className={clsx(
        "home-calendar-day",
        kindClass(kind) + todayClass(equals(day, today)),
      )}
      role="img"
      aria-label={text}
      title={text}
    />
  );
}

function Legend() {
  return (
    <div className="home-calendar-legend">
      <LegendItem
        swatchClass="home-calendar-swatch-sight-reading"
        label="Sight-reading"
      />
      <LegendItem
        swatchClass="home-calendar-swatch-playing"
        label="Pieces and scales"
      />
    </div>
  );
}

function LegendItem({
  swatchClass,
  label,
}: {
  swatchClass: string;
  label: string;
}) {
  return (
    <span className="home-calendar-legend-item">
      <span
        className={`home-calendar-swatch ${swatchClass}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
