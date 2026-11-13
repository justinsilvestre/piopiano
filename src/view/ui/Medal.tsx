import clsx from "clsx";
import type { Mode } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import { label, tierClass } from "#state/ui/medal.ts";

/** The medal earned by a score, followed by the score, or a dash without one. */
export function Medal({
  mode,
  score,
}: {
  mode: Mode;
  score: Score.Score | undefined;
}) {
  const earned = score === undefined ? undefined : Score.medal(score);
  return (
    <span className="medal-score" role="img" aria-label={label(mode, score)}>
      <MedalBadge mode={mode} earned={earned} />
      <span
        className={clsx("medal-percent", {
          "medal-percent-none": score === undefined,
        })}
        aria-hidden="true"
      >
        {score === undefined ? "—" : Score.percentLabel(score.percent)}
      </span>
    </span>
  );
}

/** The medal alone, drawn faintly when none has been earned. */
export function MedalBadge({
  mode,
  earned,
}: {
  mode: Mode;
  earned: Score.Medal | undefined;
}) {
  return (
    <span className={`medal medal-${tierClass(earned)}`} aria-hidden="true">
      <MedalIcon mode={mode} />
    </span>
  );
}

/**
 * The medals worth showing, as `shown` in `#state/progress/score.ts` gives them, in two columns: Learn, then Perform.
 * The Learn column is empty when the Perform score vouches for it, and both show a dash when nothing has been scored.
 */
export function MedalColumns({
  scores,
}: {
  scores: Readonly<{
    learn: Score.Score | undefined;
    perform: Score.Score | undefined;
  }>;
}) {
  const learnEmpty = scores.learn === undefined && scores.perform !== undefined;
  return (
    <>
      {learnEmpty ? <span /> : <Medal mode="LearnMode" score={scores.learn} />}
      <Medal mode="PerformMode" score={scores.perform} />
    </>
  );
}

/** Only the medals actually earned, as `shown` in `#state/progress/score.ts` gives them, with no placeholder for a missing score. */
export function MedalOnlyEarned({
  scores,
}: {
  scores: Readonly<{
    learn: Score.Score | undefined;
    perform: Score.Score | undefined;
  }>;
}) {
  return (
    <>
      {scores.learn !== undefined && (
        <Medal mode="LearnMode" score={scores.learn} />
      )}
      {scores.perform !== undefined && (
        <Medal mode="PerformMode" score={scores.perform} />
      )}
    </>
  );
}

/** A graduation cap for Learn and a star for Perform. */
function MedalIcon({ mode }: { mode: Mode }) {
  return (
    <span
      className={
        mode === "LearnMode"
          ? "medal-icon medal-icon-learn"
          : "medal-icon medal-icon-perform"
      }
    />
  );
}
