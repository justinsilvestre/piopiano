import clsx from "clsx";
import { member } from "#core/list.ts";
import type { Diagram } from "#state/ui/keyboardDiagram.ts";
import { isHeldAbove, keysShown } from "#state/ui/keyboardDiagram.ts";
import * as Note from "#state/ui/note.ts";

/**
 * A small picture of the keys around the target keys. Targets are marked; held keys are marked as
 * correct when they are targets and as wrong otherwise, so the user can compare what they play with
 * what they should play. It cannot be played.
 */
export function KeyboardDiagram({ config }: { config: Diagram }) {
  return (
    <div
      className={clsx("keyboard-diagram", {
        "diagram-held-above": isHeldAbove(config),
      })}
      aria-hidden="true"
    >
      {keysShown(config).map((midi) => (
        <KeyboardDiagramKey key={midi} config={config} midi={midi} />
      ))}
    </div>
  );
}

function KeyboardDiagramKey({
  config,
  midi,
}: {
  config: Diagram;
  midi: number;
}) {
  const isTarget = member(midi, config.targets);
  const isHeld = member(midi, config.held);
  return (
    <span
      className={clsx("diagram-key", {
        "key-black": Note.isBlack(midi),
        "key-target": isTarget && !isHeld,
        "key-correct": isTarget && isHeld,
        "key-wrong": isHeld && !isTarget,
      })}
    />
  );
}
