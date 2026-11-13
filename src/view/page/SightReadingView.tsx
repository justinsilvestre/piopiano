/** The view of the sight-reading home. */

import { actions } from "#state/app/appAction.ts";
import { selectionContext } from "#state/page/selectionContext.ts";
import type { Model } from "#state/page/sightReading.ts";
import { levelChoice } from "#state/page/sightReadingView.ts";
import type { Session } from "#state/session.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Select from "#state/sightReading/select.ts";
import * as Standing from "#state/sightReading/standing.ts";
import type { SightReading } from "#state/sightReading.ts";
import * as Aria from "#state/ui/aria.ts";
import type { State } from "#state/ui/instrumentBadge.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  SightReadingHistoryCalendar,
  SightReadingHistoryRecent,
} from "#view/page/SightReadingHistory.tsx";
import { SightReadingLevel } from "#view/page/SightReadingLevel.tsx";
import {
  SightReadingOptions,
  SightReadingOptionsPlacementOffer,
} from "#view/page/SightReadingOptions.tsx";
import { SightReadingToday } from "#view/page/SightReadingToday.tsx";
import { TrainingHeader } from "#view/page/TrainingHeader.tsx";
import { InstrumentBadge } from "#view/ui/InstrumentBadge.tsx";
import { LevelPicker } from "#view/ui/LevelPicker.tsx";

export function SightReadingView({
  session,
  badge,
  model,
}: {
  session: Session;
  badge: State;
  model: Model;
}) {
  const badgeView = <InstrumentBadge midi={session.midi} state={badge} />;
  const { sightReading } = session.data;
  return (
    <main className="page page-training page-sight-reading">
      {sightReading === undefined ? (
        <>
          <TrainingHeader title="Sight-reading" actions={badgeView} />
          <FirstVisit />
        </>
      ) : (
        <>
          <TrainingHeader
            title="Sight-reading"
            actions={
              <>
                <OptionsButton model={model} />
                {badgeView}
              </>
            }
          />
          {model.optionsOpen ? (
            <SightReadingOptions sightReading={sightReading} />
          ) : null}
          <Training
            session={session}
            model={model}
            sightReading={sightReading}
          />
        </>
      )}
    </main>
  );
}

function OptionsButton({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="button training-options-button"
      {...Aria.expanded(model.optionsOpen)}
      onClick={() => dispatch(actions.sightReadingOptionsToggled())}
    >
      <span className="icon icon-gear" aria-hidden="true" />
      <span className="training-options-label">Options</span>
    </button>
  );
}

function FirstVisit() {
  const dispatch = useAppDispatch();
  return (
    <section className="training-card training-intro">
      <h2 className="training-intro-title">Sight-reading training</h2>
      <p className="training-intro-lead">
        Sight-reading is playing music you have never seen before, at a steady
        pace, without stopping. Each day you read a few short excerpts from real
        pieces once through, and the app keeps track of which patterns of
        notation you read well.
      </p>
      <p className="training-intro-prompt">
        Choose a level to start at. You can change it at any time.
      </p>
      <LevelPicker
        onChoose={(level) => dispatch(actions.sightReadingLevelChosen(level))}
        choices={Level.all.map(levelChoice)}
      />
      <SightReadingOptionsPlacementOffer />
    </section>
  );
}

/** Today's set, the level check, and the level beside the history. */
function Training({
  session,
  model,
  sightReading,
}: {
  session: Session;
  model: Model;
  sightReading: SightReading;
}) {
  const inReach = Select.patternsInReach(selectionContext(session));
  return (
    <div className="training-layout">
      <div className="training-main">
        <SightReadingToday session={session} sightReading={sightReading} />
        <LevelCheck session={session} inReach={inReach} />
        <SightReadingLevel
          session={session}
          model={model}
          inReach={inReach}
          sightReading={sightReading}
        />
      </div>
      <aside className="training-side" aria-label="History">
        <SightReadingHistoryCalendar
          session={session}
          sightReading={sightReading}
        />
        <SightReadingHistoryRecent session={session} model={model} />
      </aside>
    </div>
  );
}

function LevelCheck({
  session,
  inReach,
}: {
  session: Session;
  inReach: readonly string[];
}) {
  const dispatch = useAppDispatch();
  if (
    !Standing.isLevelCheckUnlocked(
      inReach,
      session.data.exercises,
      session.data.exerciseAttempts,
    )
  )
    return null;
  return (
    <section className="training-card training-callout">
      <h2 className="training-card-title">Level check</h2>
      <p>
        Read three new exercises in a row, at the full length and difficulty of
        your level. If you average 85% of the notes right and 85% in time, you
        move up a level.
      </p>
      <button
        type="button"
        className="button button-primary"
        onClick={() =>
          dispatch(actions.sightReadingBeginPressed({ kind: "LevelCheck" }))
        }
      >
        Take the level check
      </button>
    </section>
  );
}
