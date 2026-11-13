import clsx from "clsx";
import { range } from "#core/basics.ts";
import * as Route from "#state/route.ts";
import * as ScalesLevel from "#state/scales/level.ts";
import type { Session } from "#state/session.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Standing from "#state/sightReading/standing.ts";
import { ScaleOffers } from "#view/page/ScaleOffers.tsx";

/** Home's training card: today's sight-reading, and the scales and arpeggios offered today. */
export function HomeTraining({ session }: { session: Session }) {
  return (
    <section className="home-training" aria-label="Training">
      <SightReading session={session} />
      <hr className="home-training-divider" />
      <Scales session={session} />
    </section>
  );
}

function SightReading({ session }: { session: Session }) {
  const training = session.data.sightReading;
  const sightReadingPath = Route.toPath({ kind: "SightReadingRoute" });
  if (training === undefined)
    return (
      <div className="home-training-part">
        <h2 className="home-training-title">Sight-reading</h2>
        <a className="button button-primary" href={sightReadingPath}>
          Start sight-reading training
        </a>
      </div>
    );
  const done = Standing.doneToday(
    session.zone,
    session.now,
    session.data.exerciseAttempts,
  ).length;
  return (
    <div className="home-training-part">
      <div className="home-training-heading">
        <h2 className="home-training-title">Sight-reading</h2>
        <span className="home-training-level">
          {Level.name(training.level)}
        </span>
      </div>
      <Pips done={done} goal={training.dailyGoal} />
      <div className="home-training-heading">
        <span>{`${done} of ${training.dailyGoal} today`}</span>
        <a className="button button-primary" href={sightReadingPath}>
          Continue
        </a>
      </div>
    </div>
  );
}

/** One pip for each exercise of the daily goal, filled for those done today. */
function Pips({ done, goal }: { done: number; goal: number }) {
  return (
    <span className="home-pips" aria-hidden="true">
      {range(0, goal - 1).map((index) => (
        <span
          key={index}
          className={clsx("home-pip", { "home-pip-done": index < done })}
        />
      ))}
    </span>
  );
}

function Scales({ session }: { session: Session }) {
  const chosen = session.data.scales;
  const scalesPath = Route.toPath({ kind: "ScalesRoute" });
  if (chosen === undefined)
    return (
      <div className="home-training-part">
        <h2 className="home-training-title">Scales and arpeggios</h2>
        <a className="button button-primary" href={scalesPath}>
          Choose a scales level
        </a>
      </div>
    );
  return (
    <div className="home-training-part">
      <div className="home-training-heading">
        <h2 className="home-training-title">Scales and arpeggios</h2>
        <span className="home-training-level">
          {ScalesLevel.name(chosen.level)}
        </span>
      </div>
      <ScaleOffers session={session} level={chosen.level} />
      <a className="home-training-link" href={scalesPath}>
        All scales and arpeggios
      </a>
    </div>
  );
}
