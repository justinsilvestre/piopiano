import clsx from "clsx";
import type { Mode } from "#state/progress/attempt.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import * as MedalLabel from "#state/ui/medal.ts";
import type { Scores } from "#state/ui/scorePair.ts";
import { modeClass, shownModes } from "#state/ui/scorePair.ts";
import { MedalBadge } from "#view/ui/Medal.tsx";

/** The two scores side by side, Perform always in the second column, so that scores line up from row to row. */
export function ScorePairSideBySide({ scores }: { scores: Scores }) {
  return (
    <span className="score-pair score-pair-side">
      {shownModes(scores).map(([mode, score]) => (
        <ScorePairItem key={mode} mode={mode} score={score} />
      ))}
    </span>
  );
}

function ScorePairItem({
  mode,
  score,
}: {
  mode: Mode;
  score: Score.Score | undefined;
}) {
  const earned = score === undefined ? undefined : Score.medal(score);
  return (
    <span
      className={`score-item score-item-${modeClass(mode)}`}
      role="img"
      aria-label={MedalLabel.label(mode, score)}
      title={earned === undefined ? undefined : Score.medalLabel(earned)}
    >
      <span className="score-mode" aria-hidden="true">
        {Attempt.modeLabel(mode)}
      </span>
      <span className="score-value" aria-hidden="true">
        <MedalBadge mode={mode} earned={earned} />
        <span
          className={clsx("medal-percent", {
            "medal-percent-none": score === undefined,
          })}
        >
          {score === undefined ? "—" : Score.percentLabel(score.percent)}
        </span>
      </span>
    </span>
  );
}
