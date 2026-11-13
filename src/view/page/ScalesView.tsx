import { stringToInt } from "#core/basics.ts";
import { actions } from "#state/app/appAction.ts";
import { toPath } from "#state/route.ts";
import * as Level from "#state/scales/level.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as Standing from "#state/scales/standing.ts";
import * as Unjudged from "#state/scales/unjudged.ts";
import type { Scales } from "#state/scales.ts";
import type { Session } from "#state/session.ts";
import type { State as BadgeState } from "#state/ui/instrumentBadge.ts";
import type { Choice } from "#state/ui/levelPicker.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScaleOffers } from "#view/page/ScaleOffers.tsx";
import { ScalesLevel } from "#view/page/ScalesLevel.tsx";
import { TrainingHeader } from "#view/page/TrainingHeader.tsx";
import { InstrumentBadge } from "#view/ui/InstrumentBadge.tsx";
import { LevelPicker } from "#view/ui/LevelPicker.tsx";

/** The view of the scales home, `Page.Scales`. */
export function ScalesView({
  session,
  badge,
}: {
  session: Session;
  badge: BadgeState;
}) {
  return (
    <main className="page page-training page-scales">
      <TrainingHeader
        title="Scales and arpeggios"
        actions={<InstrumentBadge midi={session.midi} state={badge} />}
      />
      {session.data.scales === undefined ? (
        <FirstVisit />
      ) : (
        <Training session={session} scales={session.data.scales} />
      )}
    </main>
  );
}

function FirstVisit() {
  const dispatch = useAppDispatch();
  return (
    <section className="training-card training-intro">
      <h2 className="training-intro-title">Scales and arpeggios training</h2>
      <p className="training-intro-lead">
        Scales and arpeggios are played from memory, up and back down, in time
        with a click. The app offers you a few of them at a time to choose from.
        You learn each one from its score first, then play it from memory, and
        the app keeps track of which ones you play well.
      </p>
      <p className="training-intro-prompt">
        Choose a level to start at. You can change it at any time.
      </p>
      <LevelPicker
        onChoose={(level) => dispatch(actions.scalesLevelChosen(level))}
        choices={Level.all.map(levelChoice)}
      />
    </section>
  );
}

function levelChoice(level: number): Choice {
  return {
    level,
    name: Level.name(level),
    description: Level.description(level),
  };
}

/** What to practice now and the level's scales and arpeggios, beside the level check, what is not judged, and the level's setting. */
function Training({ session, scales }: { session: Session; scales: Scales }) {
  return (
    <div className="training-layout">
      <div className="training-main">
        <PracticeNow session={session} scales={scales} />
        <ScalesLevel session={session} scales={scales} />
      </div>
      <aside
        className="training-side"
        aria-label="Level check and level setting"
      >
        <LevelCheck session={session} scales={scales} />
        <UnjudgedCard atLevel={scales.level} />
        <LevelSelect current={scales.level} />
      </aside>
    </div>
  );
}

function PracticeNow({
  session,
  scales,
}: {
  session: Session;
  scales: Scales;
}) {
  return (
    <section className="training-card">
      <div className="training-card-head">
        <h2 className="training-card-title">Practice now</h2>
        <p className="training-card-lead">
          Here's what to practice today, in any order you like.
        </p>
      </div>
      <ScaleOffers session={session} level={scales.level} />
    </section>
  );
}

function LevelCheck({ session, scales }: { session: Session; scales: Scales }) {
  if (
    Standing.isCheckUnlocked(
      session.zone,
      Requirements.forLevel(scales.level),
      session.data.scaleAttempts,
    )
  )
    return (
      <section className="training-card training-callout">
        <h2 className="training-card-title">Level check</h2>
        <p>
          You play one example of each kind of scale and arpeggio of your level
          from memory, one after another. If you play them all well, you move up
          a level.
        </p>
        <a
          className="button button-primary"
          href={toPath({
            kind: "ScalesExerciseRoute",
            value: { kind: "LevelCheck" },
          })}
        >
          Take the level check
        </a>
      </section>
    );
  return (
    <section className="training-card training-locked">
      <h2 className="training-card-title">
        <span className="icon icon-lock" aria-hidden="true" />
        Level check
      </h2>
      <p>
        Play every scale and arpeggio of your level well to unlock the level
        check.
      </p>
    </section>
  );
}

function UnjudgedCard({ atLevel }: { atLevel: number }) {
  const omitted = Unjudged.forLevel(atLevel);
  if (omitted.length === 0) return null;
  return (
    <section className="training-card training-footnote">
      <h2 className="training-card-title">Not judged</h2>
      <p>
        {`These are part of ABRSM's ${gradeName(atLevel)} scales and arpeggios, but the app does not judge them.`}
      </p>
      <ul>
        {omitted.map(({ requirement, reason }) => (
          <li key={requirement}>
            <strong>{requirement}</strong>
            {`: ${reason}`}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The name of the ABRSM grade that a level follows. */
function gradeName(atLevel: number): string {
  return atLevel === 0 ? "Initial Grade" : `Grade ${atLevel}`;
}

function LevelSelect({ current }: { current: number }) {
  const dispatch = useAppDispatch();
  return (
    <section className="training-card">
      <label className="training-option">
        <span className="training-option-label">Level</span>
        <select
          value={current}
          onChange={(event) =>
            dispatch(
              actions.scalesLevelChosen(
                stringToInt(event.currentTarget.value) ?? current,
              ),
            )
          }
        >
          {Level.all.map((level) => (
            <option key={level} value={level}>
              {Level.name(level)}
            </option>
          ))}
        </select>
      </label>
      <p className="training-card-lead">
        You keep your progress on every scale and arpeggio when you change
        level.
      </p>
    </section>
  );
}
