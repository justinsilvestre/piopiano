/**
 * One scale or arpeggio played from memory on the scales exercise screen: its hidden score is rendered, the user gets ready, plays it with the click, and sees it scored.
 */

import type { Posix } from "#core/time.ts";
import type { Update } from "#state/app/updated.ts";
import { updated } from "#state/app/updated.ts";
import type * as NoteColors from "#state/noteColors.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import type * as Engine from "#state/play/engine.ts";
import type { Timing } from "#state/practice/engine.ts";
import type { Attempt, Kind } from "#state/scales/attempt.ts";
import * as Item from "#state/scales/item.ts";
import * as Notation from "#state/scales/notation.ts";
import type { Request } from "#state/scales/request.ts";
import * as Speed from "#state/scales/speed.ts";
import * as Standing from "#state/scales/standing.ts";
import * as NoteColoring from "#state/score/noteColoring.ts";
import type { Step } from "#state/score/step.ts";
import type { Session } from "#state/session.ts";

/**
 * `level` is the scales level that sets the item's speed and notation, and `kind` the kind of attempt the run records.
 * `steps` are those of the item's score once it is rendered.
 */
export type Run = Readonly<{
  item: Item.Item;
  level: number;
  kind: Kind;
  musicXml: string;
  steps: readonly Step[];
  phase: Phase;
}>;

/**
 * `Rendering` waits for the hidden score to report its steps, and then either starts the count-in or gets ready.
 * `Ready` shows what to play and waits for the user to start, keeping the last key `heard` meanwhile.
 */
export type Phase =
  | { kind: "Rendering"; startsOnceLoaded: boolean }
  | { kind: "Ready"; heard: number | undefined }
  | { kind: "Playing"; value: PiecePlay.Run }
  | ({ kind: "Finished" } & Done);

/** A completed run and its scores. `play` keeps the marks of the notation. */
export type Done = Readonly<{
  play: PiecePlay.Run;
  summary: Engine.Summary;
}>;

/** The kind of attempt the first run of an item records for a request. Playing one item on its own counts as playing it again, unlike a run of a practice sitting. */
export function attemptKind(request: Request): Kind {
  switch (request.kind) {
    case "LevelCheck":
      return "LevelCheck";
    case "PlayItem":
      return "Again";
    case "Practice":
      return "Practice";
  }
}

/** The colors a run's notes are drawn in. A run that counts toward the item's standing is drawn without them. */
export function noteColoring(
  noteColors: NoteColors.NoteColors,
  run: Run,
): NoteColoring.NoteColoring | undefined {
  return Standing.isCountedKind(run.kind)
    ? undefined
    : NoteColoring.inSignatureKeys(noteColors);
}

export function fresh(level: number, kind: Kind, item: Item.Item): Run {
  return {
    item,
    level,
    kind,
    musicXml: Notation.musicXml(level, item),
    steps: [],
    phase: { kind: "Rendering", startsOnceLoaded: false },
  };
}

/** A run still rendering that starts the count-in as soon as its score is rendered, rather than waiting for the user. */
export function startingOnceLoaded(run: Run): Run {
  if (run.phase.kind === "Rendering")
    return { ...run, phase: { kind: "Rendering", startsOnceLoaded: true } };
  return run;
}

/** Takes the steps of the rendered score, and starts playing or gets ready to. */
export function loaded(
  session: Session,
  steps: readonly Step[],
  run: Run,
): Update<Run> {
  if (run.phase.kind !== "Rendering") return updated(run);
  const ready = { ...run, steps, phase: readyPhase };
  return run.phase.startsOnceLoaded ? begin(session, ready) : updated(ready);
}

const readyPhase = { kind: "Ready", heard: undefined } as const satisfies Phase;

/** The click's beats per minute, as written in the score's tempo mark. */
export function tempoBpm(run: Run): number {
  return Speed.beatsPerMinute(run.level, run.item);
}

// PLAYING

/** Starts the count-in and the click at the written tempo. Both hands are scored, since a one-hand item's score holds only that hand. */
export function begin(session: Session, run: Run): Update<Run> {
  const setup = {
    hands: "Both",
    tempoPercent: 100,
    metronome: true,
    output: session.data.settings.soundOutput,
    playOtherHand: session.data.settings.playOtherHand,
    now: session.now,
  } as const satisfies PiecePlay.Setup;
  const started = PiecePlay.start(setup, run.steps);
  if (run.phase.kind === "Ready" && started !== undefined) {
    const [play, effect] = started;
    return updated({ ...run, phase: { kind: "Playing", value: play } }, effect);
  }
  return updated(run);
}

/** Abandons a run being played, which records nothing. */
export function stop(run: Run): Run {
  if (run.phase.kind === "Playing") return { ...run, phase: readyPhase };
  return run;
}

export function withOrigin(originMs: number, run: Run): Run {
  return mapPlay((play) => PiecePlay.withOrigin(originMs, play), run);
}

export function reach(index: number, run: Run): Run {
  return mapPlay((play) => PiecePlay.reach(index, play), run);
}

/** Marks a key struck while playing, or remembers it while ready, which shows that the user's instrument is heard. */
export function strike(timing: Timing, midi: number, run: Run): Run {
  if (run.phase.kind === "Ready")
    return { ...run, phase: { kind: "Ready", heard: midi } };
  return mapPlay((play) => PiecePlay.strike(timing, midi, play), run);
}

function mapPlay(
  change: (play: PiecePlay.Run) => PiecePlay.Run,
  run: Run,
): Run {
  if (run.phase.kind === "Playing")
    return {
      ...run,
      phase: { kind: "Playing", value: change(run.phase.value) },
    };
  return run;
}

/** Scores a run that has reached its end, and gives the attempt to record. */
export function finish(
  now: Posix,
  run: Run,
): readonly [Run, (id: string) => Attempt] | undefined {
  if (run.phase.kind !== "Playing") return undefined;
  const play = run.phase.value;
  const done = { play, summary: PiecePlay.finish(play) } satisfies Done;
  return [
    { ...run, phase: { kind: "Finished", ...done } },
    (id) => attemptFor(now, run, done, id),
  ];
}

function attemptFor(now: Posix, run: Run, done: Done, id: string): Attempt {
  return {
    id,
    itemId: Item.id(run.item),
    kind: run.kind,
    level: run.level,
    notes: done.summary.notes,
    timing: done.summary.timing,
    flow: done.summary.flow,
    tempoBpm: tempoBpm(run),
    startedAt: PiecePlay.startedAt(done.play),
    durationMs: now - PiecePlay.startedAt(done.play),
  };
}

/** The same item played again after its score was shown, which is recorded as played again. */
export function again(run: Run): Run {
  if (run.phase.kind === "Finished")
    return { ...run, kind: "Again", phase: readyPhase };
  return run;
}
