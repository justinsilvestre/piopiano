/** The hints shown beside the cursor while practicing. */
import type { CSSProperties } from "react";
import type { CursorBox, Model } from "#state/page/piece.ts";
import * as Engine from "#state/practice/engine.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Session } from "#state/session.ts";
import * as KeyboardDiagram from "#state/ui/keyboardDiagram.ts";
import * as Note from "#state/ui/note.ts";
import { KeyboardDiagram as KeyboardDiagramView } from "#view/ui/KeyboardDiagram.tsx";

/**
 * A small piece of keyboard beside the cursor for each hand the user keeps missing, showing the
 * keys of the current step and the keys being held right now. It sits to the left of the cursor, over
 * music already played: the right hand's in the upper half of the line, the left hand's in the lower
 * half. At the start of a line, where there is no room, it sits above the music for the right hand and
 * below it for the left.
 */
export function PieceHints({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  const { activity, cursorBox } = model;
  if (activity.kind !== "Learning" || cursorBox === undefined) return null;
  return (
    <div>
      {Engine.hints(session.heldKeys, activity.engine).map((hint) => (
        <PieceHintsHintKeyboard key={hint.hand} box={cursorBox} hint={hint} />
      ))}
    </div>
  );
}

function PieceHintsHintKeyboard({
  box,
  hint,
}: {
  box: CursorBox;
  hint: Engine.Hint;
}) {
  const baseWidth =
    KeyboardDiagram.width({
      targets: hint.midis,
      held: [],
      otherHandHeld: [],
      growsUpward: false,
    }) + hintChrome;
  const fitsBeside = box.left - baseWidth - hintMargin >= 0;
  const content = {
    targets: hint.midis,
    held: hint.held,
    otherHandHeld: hint.otherHandHeld,
    growsUpward: !fitsBeside,
  } satisfies KeyboardDiagram.Diagram;
  const placement = hintPlacement(fitsBeside, hint.hand, box);
  return (
    <div
      role="note"
      aria-label={hintLabel(hint.hand, content)}
      className={placement.className}
      style={
        {
          left: px(
            hintLeft(box, baseWidth) - KeyboardDiagram.growthLeft(content),
          ),
          top: placement.top,
        } satisfies CSSProperties
      }
    >
      <KeyboardDiagramView config={content} />
    </div>
  );
}

/**
 * Where the left edge of a hint goes when no keys are held: ending just before the cursor when it fits
 * there, centred on the cursor otherwise. Held keys outside the hint's own range widen it outward from
 * this position, so its target keys never move. Beside the cursor it widens only to the left, away from
 * the music it would otherwise cover.
 */
function hintLeft(box: CursorBox, baseWidth: number): number {
  return box.left - baseWidth - hintMargin >= 0
    ? box.left - hintMargin - baseWidth
    : box.left - baseWidth / 2;
}

function hintPlacement(
  fitsBeside: boolean,
  hand: Hand,
  box: CursorBox,
): { className: string; top: string } {
  const middle = (box.top + box.bottom) / 2;
  if (fitsBeside)
    return hand === "RightHand"
      ? { className: "hint hint-up", top: px(middle - hintGap) }
      : { className: "hint", top: px(middle + hintGap) };
  return hand === "RightHand"
    ? { className: "hint hint-up", top: px(Math.max(0, box.top)) }
    : { className: "hint", top: px(box.bottom) };
}

/** Half the space between the right-hand and left-hand hints when both sit beside the cursor. */
const hintGap = 3;

/** The space between a hint and the cursor. */
const hintMargin = 6;

/** The width a hint adds around its keyboard: padding and border on both sides. */
const hintChrome = 10;

/**
 * The hint's text alternative: the hand and its target notes, then any notes shown as held for the
 * other hand.
 */
export function hintLabel(
  hand: Hand,
  content: KeyboardDiagram.Diagram,
): string {
  const label = `${handName(hand)} hand: ${content.targets.map(Note.name).join(", ")}`;
  const otherHandKeys = KeyboardDiagram.otherHandKeysShown(content);
  return otherHandKeys.length === 0
    ? label
    : `${label}. Held for the ${handName(otherHand(hand)).toLowerCase()} hand: ${otherHandKeys.map(Note.name).join(", ")}`;
}

function otherHand(hand: Hand): Hand {
  return hand === "RightHand" ? "LeftHand" : "RightHand";
}

function handName(hand: Hand): string {
  return hand === "RightHand" ? "Right" : "Left";
}

function px(value: number): string {
  return `${value}px`;
}
