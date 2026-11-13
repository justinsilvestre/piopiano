/** The options of sight-reading training: the daily set size, the tempo, the sources, the level, and the placement. */

import { stringToInt } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { actions } from "#state/app/appAction.ts";
import * as Level from "#state/sightReading/level.ts";
import type { SightReading } from "#state/sightReading.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

export function SightReadingOptions({
  sightReading,
}: {
  sightReading: SightReading;
}) {
  return (
    <section className="training-card training-options">
      <h2 className="training-card-title">Options</h2>
      <div className="training-options-grid">
        <Segmented
          label="Daily set size"
          choices={[3, 5, 8].map(
            (n) => [String(n), { ...sightReading, dailyGoal: n }] as const,
          )}
          current={sightReading}
        />
        <Segmented
          label="Tempo"
          choices={[
            ["Relaxed", { ...sightReading, tempoPreference: "Relaxed" }],
            ["As written", { ...sightReading, tempoPreference: "AsWritten" }],
          ]}
          current={sightReading}
        />
        <Segmented
          label="Sources"
          choices={[
            ["Own pieces only", { ...sightReading, sources: "OwnPieces" }],
            [
              "Own and built-in pieces",
              { ...sightReading, sources: "OwnAndBuiltIn" },
            ],
          ]}
          current={sightReading}
        />
        <LevelSelect current={sightReading.level} />
      </div>
      <SightReadingOptionsPlacementOffer />
    </section>
  );
}

/** A row of buttons, each giving the options a different value; the button whose options match the current ones is shown as chosen. */
function Segmented({
  label,
  choices,
  current,
}: {
  label: string;
  choices: readonly (readonly [string, SightReading])[];
  current: SightReading;
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="training-option">
      <span className="training-option-label">{label}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup */}
      <div className="training-segmented" role="group" aria-label={label}>
        {choices.map(([choiceLabel, choice]) => (
          <button
            key={choiceLabel}
            type="button"
            className="training-segment"
            {...Aria.pressed(equals(choice, current))}
            onClick={() => dispatch(actions.sightReadingOptionsChanged(choice))}
          >
            {choiceLabel}
          </button>
        ))}
      </div>
    </div>
  );
}

function LevelSelect({ current }: { current: number }) {
  const dispatch = useAppDispatch();
  return (
    <label className="training-option">
      <span className="training-option-label">Level</span>
      <select
        value={String(current)}
        onChange={(event) =>
          dispatch(
            actions.sightReadingLevelChosen(
              stringToInt(event.currentTarget.value) ?? current,
            ),
          )
        }
      >
        {Level.all.map((n) => (
          <option key={n} value={String(n)}>
            {Level.name(n)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SightReadingOptionsPlacementOffer() {
  const dispatch = useAppDispatch();
  return (
    <div className="placement-offer">
      <p>
        Not sure? Read one exercise per level, starting at the Initial level,
        until one goes poorly. You start at the last level that went well.
      </p>
      <button
        type="button"
        className="button"
        onClick={() =>
          dispatch(actions.sightReadingBeginPressed({ kind: "Placement" }))
        }
      >
        Take the placement
      </button>
    </div>
  );
}
