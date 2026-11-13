import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type {
  Excerpt,
  Model,
  PatternSamples,
} from "#state/page/exerciseSamples.ts";
import { samplesAt } from "#state/page/exerciseSamples.ts";
import { caption } from "#state/page/exerciseSamplesView.ts";
import type { Session } from "#state/session.ts";
import type { Entry } from "#state/sightReading/exerciseIndex.ts";
import * as Level from "#state/sightReading/level.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";

/** The view of the development-only page of example exercises. */
export function ExerciseSamplesView({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  return (
    <main className="page exercise-samples">
      <h1>Example exercises</h1>
      <ExerciseSamplesViewControls model={model} />
      <p>{Level.description(model.level)}</p>
      <ExerciseSamplesViewIndexNote session={session} />
      {samplesAt(session, model).map((samples) => (
        <ExerciseSamplesViewPatternSection
          key={samples.pattern.id}
          session={session}
          model={model}
          samples={samples}
        />
      ))}
    </main>
  );
}

function ExerciseSamplesViewControls({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    <div className="button-row">
      {Level.all.map((level) => (
        <ExerciseSamplesViewLevelButton
          key={level}
          current={model.level}
          level={level}
        />
      ))}
      <button
        type="button"
        className="button"
        onClick={() => dispatch(actions.exerciseSamplesShufflePressed())}
      >
        Shuffle
      </button>
    </div>
  );
}

function ExerciseSamplesViewLevelButton({
  current,
  level,
}: {
  current: number;
  level: number;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className={clsx("button", { "button-primary": level === current })}
      onClick={() => dispatch(actions.exerciseSamplesLevelChosen(level))}
    >
      {Level.name(level)}
    </button>
  );
}

function ExerciseSamplesViewIndexNote({ session }: { session: Session }) {
  switch (session.builtInIndex.kind) {
    case "Read":
      return null;

    case "Unreadable":
      return (
        <p className="notice">
          The shipped exercise index was not used, perhaps because it was made
          by another analyser version. Only pieces analysed on this device are
          shown.
        </p>
      );

    default:
      return <p className="loading">Reading the exercise index…</p>;
  }
}

function ExerciseSamplesViewPatternSection({
  session,
  model,
  samples,
}: {
  session: Session;
  model: Model;
  samples: PatternSamples;
}) {
  return (
    <section>
      <h2>{`${samples.pattern.name} (${samples.pattern.id})`}</h2>
      <p>{`${samples.total} excerpts at this level contain it.`}</p>
      <div className="exercise-samples-row">
        {samples.picks.map(([key, entry]) => (
          <ExerciseSamplesViewSample
            key={key}
            session={session}
            excerpt={model.excerpts.get(key)}
            entry={entry}
          />
        ))}
      </div>
    </section>
  );
}

function ExerciseSamplesViewSample({
  session,
  excerpt,
  entry,
}: {
  session: Session;
  excerpt: Excerpt | undefined;
  entry: Entry;
}) {
  return (
    <figure>
      <ExerciseSamplesViewExcerpt excerpt={excerpt} />
      <figcaption>
        {caption(session, entry).map((line, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines have no ids of their own and never reorder.
          <div key={index}>{line}</div>
        ))}
      </figcaption>
    </figure>
  );
}

function ExerciseSamplesViewExcerpt({
  excerpt,
}: {
  excerpt: Excerpt | undefined;
}) {
  switch (excerpt?.kind) {
    case "Built":
      return (
        <ScoreSheet
          properties={{ xml: excerpt.value }}
          attributes={{ zoom: "60" }}
        />
      );

    case "Failed":
      return <p>The excerpt could not be built.</p>;

    default:
      return <p className="loading">Building…</p>;
  }
}
