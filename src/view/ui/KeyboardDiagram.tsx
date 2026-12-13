import clsx from "clsx";
import { member } from "#core/list.ts";
import type { Diagram } from "#state/ui/keyboardDiagram.ts";
import {
  isHeldAbove,
  keysShown,
  otherHandKeysShown,
} from "#state/ui/keyboardDiagram.ts";
import * as Note from "#state/ui/note.ts";

/**
 * A small picture of the keys around the target keys. Targets are marked; held keys are marked as
 * correct when they are targets and as wrong otherwise, so the user can compare what they play with
 * what they should play. Keys held for the other hand have a neutral mark of their own. It cannot be played.
 */
export function KeyboardDiagram({ config }: { config: Diagram }) {
  const otherHandKeys = otherHandKeysShown(config);
  return (
    <div
      className={clsx("keyboard-diagram", {
        "diagram-held-above": isHeldAbove(config),
      })}
      aria-hidden="true"
    >
      {keysShown(config).map((midi) => (
        <KeyboardDiagramKey
          key={midi}
          config={config}
          midi={midi}
          isOtherHand={member(midi, otherHandKeys)}
        />
      ))}
    </div>
  );
}

function KeyboardDiagramKey({
  config,
  midi,
  isOtherHand,
}: {
  config: Diagram;
  midi: number;
  isOtherHand: boolean;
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
        "key-other-hand": isOtherHand,
      })}
    />
  );
}
