import type { Choice } from "#state/ui/levelPicker.ts";

export function LevelPicker({
  onChoose,
  choices,
}: {
  onChoose: (level: number) => void;
  choices: readonly Choice[];
}) {
  return (
    <ol className="level-picker">
      {choices.map((choice) => (
        <LevelPickerChoice
          key={choice.level}
          onChoose={onChoose}
          choice={choice}
        />
      ))}
    </ol>
  );
}

function LevelPickerChoice({
  onChoose,
  choice: { level, name, description },
}: {
  onChoose: (level: number) => void;
  choice: Choice;
}) {
  return (
    <li>
      <button
        type="button"
        className="level-picker-choice"
        onClick={() => onChoose(level)}
      >
        <strong className="level-picker-name">{name}</strong>
        <span className="level-picker-description">{description}</span>
        <span
          className="icon icon-chevron level-picker-arrow"
          aria-hidden="true"
        />
      </button>
    </li>
  );
}
