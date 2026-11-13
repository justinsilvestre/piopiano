/** The history on the sight-reading home: a calendar of the daily sets of recent weeks, and the recent exercises. */

import clsx from "clsx";
import { equals } from "#core/equals.ts";
import { groupWhile } from "#core/list.ts";
import { actions } from "#state/app/appAction.ts";
import * as Calendar from "#state/calendar.ts";
import type { Model } from "#state/page/sightReading.ts";
import {
  kindNote,
  markClass,
  markText,
  monthLabel,
} from "#state/page/sightReadingHistory.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import * as Session from "#state/session.ts";
import type { SightReading } from "#state/sightReading.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ShowMore } from "#view/ui/ShowMore.tsx";

// CALENDAR

type MarkedDay = readonly [Summary.Day, Summary.DayMark];

/** The weeks run down the card, each from Monday to Sunday, with every day marked by how far its set got. */
export function SightReadingHistoryCalendar({
  session,
  sightReading,
}: {
  session: Session.Session;
  sightReading: SightReading;
}) {
  const today = Calendar.dayKey(session.zone, session.now);
  const weeks = Summary.calendar(
    session.zone,
    session.now,
    session.data.exerciseAttempts,
  ).map((days) =>
    days.map(
      (day) =>
        [day, Summary.dayMark(today, sightReading.dailyGoal, day)] as const,
    ),
  );
  const completed = weeks
    .flat()
    .filter(([, mark]) => mark === "SetCompleted").length;
  return (
    <section className="training-card">
      <div className="training-card-head training-card-head-row">
        <h2 className="training-card-title">Daily sets</h2>
        <span className="training-card-aside">
          {`${Format.quantity(completed, "set", "sets")} in the last ${weeks.length} weeks`}
        </span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup */}
      <div
        className="set-calendar"
        role="group"
        aria-label="Daily sets in recent weeks"
      >
        <Weekdays />
        {weeks.map((days, index) => (
          <Week
            key={Calendar.dayNumber(days[0]?.[0].day ?? [0, 1, 1])}
            today={today}
            dailyGoal={sightReading.dailyGoal}
            index={index}
            days={days}
          />
        ))}
      </div>
      <div className="set-calendar-legend">
        <LegendItem markClassName="set-day-completed" label="Completed" />
        <LegendItem markClassName="set-day-started" label="Partly done" />
      </div>
    </section>
  );
}

function Weekdays() {
  return (
    <div className="set-calendar-row set-calendar-weekdays" aria-hidden="true">
      <span />
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
        <span key={label}>{label}</span>
      ))}
    </div>
  );
}

function Week({
  today,
  dailyGoal,
  index,
  days,
}: {
  today: Calendar.Day;
  dailyGoal: number;
  index: number;
  days: readonly MarkedDay[];
}) {
  return (
    <div className="set-calendar-row">
      <span className="set-calendar-month" aria-hidden="true">
        {monthLabel(
          index,
          days.map(([entry]) => entry.day),
        )}
      </span>
      {days.map((markedDay) => (
        <DayCell
          key={Calendar.dayNumber(markedDay[0].day)}
          today={today}
          dailyGoal={dailyGoal}
          markedDay={markedDay}
        />
      ))}
    </div>
  );
}

function DayCell({
  today,
  dailyGoal,
  markedDay: [{ day, done }, mark],
}: {
  today: Calendar.Day;
  dailyGoal: number;
  markedDay: MarkedDay;
}) {
  const number = day[2];
  if (mark === "Upcoming")
    return (
      <span className="set-day set-day-upcoming" aria-hidden="true">
        {number}
      </span>
    );
  const description = `${Format.calendarDay(day)}: ${markText(dailyGoal, done, mark)}`;
  return (
    <span
      className={clsx(
        "set-day",
        markClass(mark),
        equals(day, today) && "set-day-today",
      )}
      role="img"
      aria-label={description}
      title={description}
    >
      {number}
    </span>
  );
}

function LegendItem({
  markClassName,
  label,
}: {
  markClassName: string;
  label: string;
}) {
  return (
    <span className="set-calendar-legend-item">
      <span
        className={`set-day set-day-swatch ${markClassName}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

// RECENT EXERCISES

/** The recent exercises under the day they were read on, most recent first, a few at a time. */
export function SightReadingHistoryRecent({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  const entries = Summary.recentEntries(
    session.data.exercises,
    session.data.exerciseAttempts,
  );
  const dayOf = (entry: Summary.Entry) =>
    Calendar.dayKey(session.zone, entry.attempt.startedAt);
  return (
    <section className="training-card">
      <h2 className="training-card-title">Recent exercises</h2>
      {entries.length === 0 ? (
        <p className="history-empty">No exercises yet.</p>
      ) : (
        groupWhile(
          (one, other) => equals(dayOf(one), dayOf(other)),
          entries.slice(0, Math.max(0, model.entriesShown)),
        ).map(([first, others]) => (
          <DayGroup
            key={first.attempt.id}
            session={session}
            first={first}
            others={others}
          />
        ))
      )}
      <ShowMore
        onPress={() => dispatch(actions.sightReadingMoreEntriesPressed())}
        plural="exercises"
        shown={Math.min(model.entriesShown, entries.length)}
        total={entries.length}
      />
    </section>
  );
}

function DayGroup({
  session,
  first,
  others,
}: {
  session: Session.Session;
  first: Summary.Entry;
  others: readonly Summary.Entry[];
}) {
  return (
    <>
      <h3 className="training-group-title">
        {Format.shortDay(session.zone, session.now, first.attempt.startedAt)}
      </h3>
      <ul className="exercise-history">
        {[first, ...others].map((entry) => (
          <EntryRow key={entry.attempt.id} session={session} entry={entry} />
        ))}
      </ul>
    </>
  );
}

function EntryRow({
  session,
  entry: { exercise, attempt },
}: {
  session: Session.Session;
  entry: Summary.Entry;
}) {
  const dispatch = useAppDispatch();
  const { title, composer, measures } = Summary.sourceParts(
    Session.pieces(session),
    exercise,
  );
  const notes = [
    ...kindNote(attempt.kind),
    ...exercise.adaptations.map((adaptation) =>
      Summary.adaptationText(exercise.patternIds, adaptation),
    ),
  ];
  return (
    <li>
      <button
        type="button"
        className="exercise-entry"
        onClick={() =>
          dispatch(
            actions.sightReadingBeginPressed({
              kind: "ViewAttempt",
              value: attempt.id,
            }),
          )
        }
      >
        <span className="exercise-entry-title">{title}</span>
        <span className="exercise-entry-detail">
          {[
            ...[composer, measures].filter((part) => part !== ""),
            ...notes,
          ].join(" · ")}
        </span>
        <span className="exercise-entry-scores">
          <EntryScore label="Notes" value={Format.percent(attempt.notes)} />
          <EntryScore
            label="Timing"
            value={Format.percentOrDash(attempt.timing)}
          />
          <EntryScore label="Flow" value={Format.percent(attempt.flow)} />
        </span>
      </button>
    </li>
  );
}

function EntryScore({ label, value }: { label: string; value: string }) {
  return (
    <span className="exercise-entry-score">
      <span className="exercise-entry-score-label">{`${label} `}</span>
      {value}
    </span>
  );
}
