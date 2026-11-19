/**
 * What the exercise screen shows, worked out from its model: a one-line header, the phase's controls, the excerpt's notation, and the result.
 * The view is in `ExerciseView.tsx`.
 */

import type { Json } from "#core/json.ts";
import { filterMap } from "#core/list.ts";
import * as Midi from "#state/midi.ts";
import type { Model } from "#state/page/exercise.ts";
import * as ExerciseRun from "#state/page/exerciseRun.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import type * as Engine from "#state/play/engine.ts";
import * as Key from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Step } from "#state/score/step.ts";
import * as Session from "#state/session.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/** Notation is drawn larger than in the score view, since an excerpt is short. */
export const zoomPercent = 130;

export function headerParts(model: Model, run: ExerciseRun.Run): string[] {
  const [first] = run.steps;
  const written = filterMap(
    (text) => text,
    [
      keyText(run.steps),
      first && `${first.timeSignature.beats}/${first.timeSignature.beatType}`,
    ],
  );
  return [
    `${model.position} of ${model.total}`,
    roleText(run),
    ...written,
    `♩ = ${run.exercise.tempoBpm}`,
  ];
}

/**
 * The key an excerpt is written in: its opening key signature, read in the mode the score states, or else in the mode of the key found from its notes.
 * A key signature stands for a major key and its relative minor, so naming it by the signature alone would call a D minor excerpt F major.
 */
export function keyText(steps: readonly Step[]): string | undefined {
  const [first] = steps;
  if (first === undefined) return undefined;
  return Key.name(
    Key.fromSignature(modeOf(first, steps), first.keySignature.fifths),
  );
}

function modeOf(first: Step, steps: readonly Step[]): Mode {
  return first.keySignature.mode ?? KeyFinding.ofSteps(steps)?.mode ?? "Major";
}

function roleText(run: ExerciseRun.Run): string {
  const patternId = ExerciseRun.focusPatternId(run);
  const found = patternId === undefined ? undefined : Pattern.byId(patternId);
  const pattern = found === undefined ? "" : `: ${found.name}`;
  switch (run.role?.kind) {
    case "WarmUp":
      return "Warm-up";

    case "Focus":
      return `Focus${pattern}`;

    case "Mixed":
      return "Mixed";

    case "Stretch":
      return `Stretch${pattern}`;

    case "Check":
      return run.kind === "Placement" ? "Placement" : "Level check";

    case undefined:
      return "Again";
  }
}

export function isUnderWay(phase: ExerciseRun.Phase): boolean {
  return phase.kind !== "Finished" && phase.kind !== "Reviewing";
}

/** Whether the screen waits for a first key, showing nothing of the excerpt, before the first exercise of a set. */
export function isCheckingKeyboard(
  isKeyboardHeard: boolean,
  phase: ExerciseRun.Phase,
): boolean {
  if (isKeyboardHeard) return false;
  return (
    phase.kind === "Building" ||
    phase.kind === "Rendering" ||
    phase.kind === "Checking"
  );
}

/** Whether the excerpt's notation is kept out of sight: before the keyboard is heard, and while a new pattern's card is shown, so that no time for looking the music over passes before the countdown. */
export function isNotationHidden(
  isKeyboardHeard: boolean,
  phase: ExerciseRun.Phase,
): boolean {
  return (
    phase.kind === "Introducing" || isCheckingKeyboard(isKeyboardHeard, phase)
  );
}

export function keyboardCheckText(midi: Midi.State): string {
  return Midi.activeInput(midi) === undefined
    ? "No keyboard is connected yet. Plug yours in, then play any key to begin."
    : "Play any key on your keyboard to begin.";
}

/**
 * The step the cursor is at. Once the run is finished it stays on the last step reached,
 * where the marks of that step belong.
 */
export function cursorOf(phase: ExerciseRun.Phase): number {
  switch (phase.kind) {
    case "Playing":
      return phase.cursor;

    case "Finished":
      return PiecePlay.cursorIndex(phase.play) ?? 0;

    default:
      return 0;
  }
}

export function cursorState(phase: ExerciseRun.Phase): string {
  return phase.kind === "Playing" ? "playing" : "idle";
}

/** The measures holding the focus pattern, highlighted while the user looks over a pattern they have not met. */
export function highlighted(run: ExerciseRun.Run): string {
  if (run.phase.kind !== "Looking" || run.role?.kind !== "Stretch") return "";
  return filterMap(
    (ref) =>
      run.steps.find((step) => step.index === ref.stepIndex)?.measureNumber,
    Pattern.covers(run.role.value, run.steps),
  ).join(",");
}

/** The marks shown on the notation, in the form the notation element reads. */
export function encodeMarks(phase: ExerciseRun.Phase): Json {
  switch (phase.kind) {
    case "Playing":
    case "Finished":
      return marksOf(phase.play);

    default:
      return encodeStepMarks({ correct: [], wrong: [], missed: [] }, []);
  }
}

function marksOf(play: PiecePlay.Run): Json {
  return encodeStepMarks(PiecePlay.marks(play), PiecePlay.earlierMarks(play));
}

function encodeStepMarks(
  current: Engine.Marks,
  earlier: readonly PiecePlay.EarlierMarks[],
): Json {
  return {
    ...stepMarksFields(current),
    earlier: earlier.map((each) => ({
      index: each.index,
      ...stepMarksFields(each.marks),
    })),
  };
}

function stepMarksFields(marks: Engine.Marks) {
  return {
    correct: [...marks.correct],
    wrong: [...marks.wrong],
    missed: [...marks.missed],
  };
}

export function sourceLine(
  session: Session.Session,
  run: ExerciseRun.Run,
): string {
  const source = Summary.sourceText(Session.pieces(session), run.exercise);
  const { adaptations, patternIds } = run.exercise;
  if (adaptations.length === 0) return source;
  const texts = adaptations.map((each) =>
    Summary.adaptationText(patternIds, each),
  );
  return `${source} (${texts.join(", ")})`;
}

export function startingLevelName(level: number): string {
  return level === Level.first ? "the Initial level" : Level.name(level);
}
