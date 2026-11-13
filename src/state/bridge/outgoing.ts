/** Effects that send messages to the bridges. Each function builds one tagged message and sends it. */
import type { Json } from "#core/json.ts";
import { type Effect, send } from "#state/app/effect.ts";
import type { Prompt } from "#state/assistant/prompt.ts";
import * as Prompts from "#state/assistant/prompt.ts";
import type * as Bundle from "#state/bundle.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import type { Beat } from "#state/play/timing.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Scales from "#state/scales.ts";
import type {
  Click,
  ScheduledNote,
  ScheduledStep,
} from "#state/score/schedule.ts";
import * as Schedule from "#state/score/schedule.ts";
import type { Assistant } from "#state/settings/assistant.ts";
import type { SoundOutput } from "#state/settings.ts";
import * as Settings from "#state/settings.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as SightReading from "#state/sightReading.ts";
import type { Outgoing } from "#web/protocol.ts";

export type Store =
  | "Pieces"
  | "BuiltInChoices"
  | "Sections"
  | "Attempts"
  | "Exercises"
  | "ExerciseAttempts"
  | "ScaleAttempts"
  | "Analyses"
  | "SightReadingStore"
  | "ScalesStore"
  | "SettingsStore";

export const loadStorage = (): Effect => message("storage/load", {});

export function putRecord(store: Store, record: Json): Effect {
  return message("storage/put", { store: encodeStore(store), record });
}

export function deleteRecords(store: Store, ids: readonly string[]): Effect {
  return message("storage/delete", { store: encodeStore(store), ids });
}

export const clearStorage = (): Effect => message("storage/clear", {});

/** Replaces everything in storage in one transaction, so that an import is all or nothing. */
export function replaceAll(data: Bundle.Data): Effect {
  return message("storage/replaceAll", {
    pieces: data.pieces.map(Piece.encode),
    builtInChoices: data.builtInChoices.map(BuiltIn.encodeChoice),
    sections: data.sections.map(Section.encode),
    attempts: data.attempts.map(Attempt.encode),
    exercises: data.exercises.map(Exercise.encode),
    exerciseAttempts: data.exerciseAttempts.map(ExerciseAttempt.encode),
    scaleAttempts: data.scaleAttempts.map(ScaleAttempt.encode),
    sightReading:
      data.sightReading === undefined
        ? null
        : SightReading.encode(data.sightReading),
    scales: data.scales === undefined ? null : Scales.encode(data.scales),
    settings: Settings.encode(data.settings),
  });
}

/** Stores the assistant's password in a record of its own, or removes it. */
export function putAssistantPassword(password: string | undefined): Effect {
  return message("storage/putAssistantPassword", {
    password: password ?? null,
  });
}

export function selectMidiInput(id: string | undefined): Effect {
  return message("midi/selectInput", { id: id ?? null });
}

/** Sounds notes right away, for the user's own playing or the accompanying hand. */
export function playNotes(
  output: SoundOutput,
  notes: readonly ScheduledNote[],
): Effect {
  return message("sound/play", {
    output: encodeOutput(output),
    notes: notes.map(encodeNote),
  });
}

export const stopSounds = (): Effect => message("sound/stopAll", {});

/** Sounds a short timed run of steps, such as the accompanying hand, without moving the cursor. */
export function playSequence(
  output: SoundOutput,
  steps: readonly ScheduledStep[],
): Effect {
  return message("sound/sequence", {
    output: encodeOutput(output),
    steps: Schedule.encode(steps),
  });
}

/** Plays a run of steps with the cursor following, along with any metronome clicks. */
export function startPlayback(
  output: SoundOutput,
  loop: boolean,
  steps: readonly ScheduledStep[],
  clicks: readonly Click[],
): Effect {
  return message("playback/start", {
    output: encodeOutput(output),
    loop,
    steps: Schedule.encode(steps),
    clicks: Schedule.encodeClicks(clicks),
  });
}

/** Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played. */
export function setPlaybackClicks(clicks: readonly Click[]): Effect {
  return message("playback/clicks", { clicks: Schedule.encodeClicks(clicks) });
}

/** Clicks every beat until playback stops, accenting the first beat of each measure. */
export function startMetronome(beat: Beat): Effect {
  return message("metronome/start", {
    beatSeconds: beat.seconds,
    beatsPerMeasure: beat.perMeasure,
  });
}

export const stopPlayback = (): Effect => message("playback/stop", {});

export const pickScores = (): Effect => message("files/pickScores", {});

export const pickBundle = (): Effect => message("files/pickBundle", {});

export function downloadFile(name: string, text: string): Effect {
  return message("files/download", { name, text });
}

/** Asks the files bridge for the text a stored score declares about itself. */
export function readDeclarations(piece: Piece.Piece): Effect {
  return message("files/readDeclarations", {
    pieceId: piece.id,
    musicXml: piece.musicXml,
  });
}

/** Asks for the steps and measures of a piece's score to be worked out without showing it. */
export function extractScore(piece: Piece.Piece): Effect {
  return message("score/extract", {
    pieceId: piece.id,
    score: encodeScore(piece),
  });
}

/**
 * Asks for the MusicXML of an excerpt of a piece: the measures at the given written positions, counted from 0 and inclusive, with the adaptations applied
 * and the given tempo, in quarter notes per minute, written as its only tempo.
 * The answer comes back with the same request id.
 */
export function buildExcerpt(
  requestId: string,
  piece: Piece.Piece,
  excerpt: Readonly<{
    firstMeasure: number;
    lastMeasure: number;
    adaptations: readonly Adaptation[];
    tempoBpm: number;
  }>,
): Effect {
  return message("excerpt/build", {
    requestId,
    score: encodeScore(piece),
    firstMeasure: excerpt.firstMeasure,
    lastMeasure: excerpt.lastMeasure,
    adaptations: excerpt.adaptations.map(Exercise.encodeAdaptation),
    tempoBpm: excerpt.tempoBpm,
  });
}

/** Asks for the entries of the built-in pieces. */
export const listBuiltIns = (): Effect => message("builtIn/list", {});

/** Asks for the exercise index of the built-in pieces. */
export const readBuiltInIndex = (): Effect => message("builtIn/readIndex", {});

/** Asks for the MusicXML of a built-in piece, so that it can be shown. */
export function loadBuiltIn(edition: Piece.Edition, pieceId: string): Effect {
  return message("builtIn/load", { pieceId, file: edition.file });
}

/** A piece's score for the bridges: the stored MusicXML of a piece of the user's own, or the file of a built-in one, which the bridge reads only when it needs it. */
function encodeScore(piece: Piece.Piece): Json {
  return piece.edition !== undefined
    ? { kind: "builtIn", file: piece.edition.file }
    : { kind: "text", musicXml: piece.musicXml };
}

/** Checks the connection to the assistant's server by listing its models. */
export function listAssistantModels(
  assistant: Assistant,
  password: string,
): Effect {
  return message("assistant/listModels", {
    server: encodeServer(assistant, password),
  });
}

/** Sends a prompt to the assistant. The reply comes back with the same request id. */
export function askAssistant(
  assistant: Assistant,
  password: string,
  requestId: string,
  prompt: Prompt,
): Effect {
  return message("assistant/chat", {
    requestId,
    server: encodeServer(assistant, password),
    model: assistant.model,
    messages: [
      encodeChatMessage(["system", prompt.system]),
      encodeChatMessage(["user", prompt.user]),
    ],
    format: Prompts.schema,
    options: { temperature: 0.1 },
  });
}

function encodeServer(assistant: Assistant, password: string): Json {
  return {
    url: assistant.serverUrl.trim(),
    username: assistant.username,
    password,
  };
}

function encodeChatMessage([role, content]: readonly [string, string]): Json {
  return { role, content };
}

function message(tag: string, fields: Readonly<Record<string, unknown>>) {
  return send({ tag, ...fields } as Outgoing);
}

function encodeStore(store: Store): string {
  switch (store) {
    case "Pieces":
      return "pieces";
    case "BuiltInChoices":
      return "builtInChoices";
    case "Sections":
      return "sections";
    case "Attempts":
      return "attempts";
    case "Exercises":
      return "exercises";
    case "ExerciseAttempts":
      return "exerciseAttempts";
    case "ScaleAttempts":
      return "scaleAttempts";
    case "Analyses":
      return "analyses";
    case "SightReadingStore":
      return "sightReading";
    case "ScalesStore":
      return "scales";
    case "SettingsStore":
      return "settings";
  }
}

function encodeOutput(output: SoundOutput): string {
  return output.kind === "BuiltInSynth" ? "synth" : `midi:${output.value}`;
}

function encodeNote(note: ScheduledNote): Json {
  return { midi: note.midi, duration: note.durationSeconds };
}
