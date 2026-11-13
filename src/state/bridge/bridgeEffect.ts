/** Effects performed by the bridges, and the functions that build them. */
import type { Json } from "#core/json.ts";
import type { Prompt } from "#state/assistant/prompt.ts";
import * as Prompts from "#state/assistant/prompt.ts";
import type {
  AssistantServer,
  ChatRequest,
  ExcerptRequest,
  Playback,
  ReplacedRecords,
  ScoreSource,
  Store,
} from "#state/bridge/bridges.ts";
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
import type { Assistant } from "#state/settings/assistant.ts";
import type { SoundOutput } from "#state/settings.ts";
import * as Settings from "#state/settings.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as SightReading from "#state/sightReading.ts";

export type BridgeEffect =
  | Readonly<{ type: "loadStorage" }>
  | Readonly<{ type: "putRecord"; store: Store; record: Json }>
  | Readonly<{ type: "deleteRecords"; store: Store; ids: readonly string[] }>
  | Readonly<{ type: "clearStorage" }>
  | Readonly<{ type: "replaceAll"; records: ReplacedRecords }>
  | Readonly<{ type: "putAssistantPassword"; password: string | undefined }>
  | Readonly<{ type: "selectMidiInput"; id: string | undefined }>
  | Readonly<{
      type: "playNotes";
      output: SoundOutput;
      notes: readonly ScheduledNote[];
    }>
  | Readonly<{
      type: "playSequence";
      output: SoundOutput;
      steps: readonly ScheduledStep[];
    }>
  | Readonly<{ type: "stopSounds" }>
  | Readonly<{ type: "startPlayback"; playback: Playback }>
  | Readonly<{ type: "setPlaybackClicks"; clicks: readonly Click[] }>
  | Readonly<{ type: "startMetronome"; beat: Beat }>
  | Readonly<{ type: "stopPlayback" }>
  | Readonly<{ type: "pickScores" }>
  | Readonly<{ type: "pickBundle" }>
  | Readonly<{ type: "downloadFile"; name: string; text: string }>
  | Readonly<{ type: "readDeclarations"; pieceId: string; musicXml: string }>
  | Readonly<{ type: "extractScore"; pieceId: string; score: ScoreSource }>
  | Readonly<{
      type: "buildExcerpt";
      requestId: string;
      score: ScoreSource;
      excerpt: ExcerptRequest;
    }>
  | Readonly<{ type: "listBuiltIns" }>
  | Readonly<{ type: "readBuiltInIndex" }>
  | Readonly<{ type: "loadBuiltIn"; pieceId: string; file: string }>
  | Readonly<{ type: "listAssistantModels"; server: AssistantServer }>
  | Readonly<{ type: "askAssistant"; requestId: string; chat: ChatRequest }>;

export const loadStorage = () =>
  ({ type: "loadStorage" }) as const satisfies BridgeEffect;

export const putRecord = (store: Store, record: Json) =>
  ({ type: "putRecord", store, record }) as const satisfies BridgeEffect;

export const deleteRecords = (store: Store, ids: readonly string[]) =>
  ({ type: "deleteRecords", store, ids }) as const satisfies BridgeEffect;

export const clearStorage = () =>
  ({ type: "clearStorage" }) as const satisfies BridgeEffect;

/** Replaces everything in storage in one transaction, so that an import is all or nothing. */
export const replaceAll = (data: Bundle.Data) =>
  ({
    type: "replaceAll",
    records: encodeRecords(data),
  }) as const satisfies BridgeEffect;

/** Stores the assistant's password in a record of its own, or removes it. */
export const putAssistantPassword = (password: string | undefined) =>
  ({ type: "putAssistantPassword", password }) as const satisfies BridgeEffect;

export const selectMidiInput = (id: string | undefined) =>
  ({ type: "selectMidiInput", id }) as const satisfies BridgeEffect;

/** Sounds notes right away, for the user's own playing or the accompanying hand. */
export const playNotes = (
  output: SoundOutput,
  notes: readonly ScheduledNote[],
) => ({ type: "playNotes", output, notes }) as const satisfies BridgeEffect;

export const stopSounds = () =>
  ({ type: "stopSounds" }) as const satisfies BridgeEffect;

/** Sounds a short timed run of steps, such as the accompanying hand, without moving the cursor. */
export const playSequence = (
  output: SoundOutput,
  steps: readonly ScheduledStep[],
) => ({ type: "playSequence", output, steps }) as const satisfies BridgeEffect;

/** Plays a run of steps with the cursor following, along with any metronome clicks. */
export const startPlayback = (
  output: SoundOutput,
  loop: boolean,
  steps: readonly ScheduledStep[],
  clicks: readonly Click[],
) =>
  ({
    type: "startPlayback",
    playback: { output, loop, steps, clicks },
  }) as const satisfies BridgeEffect;

/** Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played. */
export const setPlaybackClicks = (clicks: readonly Click[]) =>
  ({ type: "setPlaybackClicks", clicks }) as const satisfies BridgeEffect;

/** Clicks every beat until playback stops, accenting the first beat of each measure. */
export const startMetronome = (beat: Beat) =>
  ({ type: "startMetronome", beat }) as const satisfies BridgeEffect;

export const stopPlayback = () =>
  ({ type: "stopPlayback" }) as const satisfies BridgeEffect;

export const pickScores = () =>
  ({ type: "pickScores" }) as const satisfies BridgeEffect;

export const pickBundle = () =>
  ({ type: "pickBundle" }) as const satisfies BridgeEffect;

export const downloadFile = (name: string, text: string) =>
  ({ type: "downloadFile", name, text }) as const satisfies BridgeEffect;

/** Reads the text a stored score declares about itself. */
export const readDeclarations = (piece: Piece.Piece) =>
  ({
    type: "readDeclarations",
    pieceId: piece.id,
    musicXml: piece.musicXml,
  }) as const satisfies BridgeEffect;

/** Works out the steps and measures of a piece's score without showing it. */
export const extractScore = (piece: Piece.Piece) =>
  ({
    type: "extractScore",
    pieceId: piece.id,
    score: scoreOf(piece),
  }) as const satisfies BridgeEffect;

/** Builds the MusicXML of an excerpt of a piece. The answer comes back with the same request id. */
export const buildExcerpt = (
  requestId: string,
  piece: Piece.Piece,
  excerpt: ExcerptRequest,
) =>
  ({
    type: "buildExcerpt",
    requestId,
    score: scoreOf(piece),
    excerpt,
  }) as const satisfies BridgeEffect;

/** Reads the entries of the built-in pieces. */
export const listBuiltIns = () =>
  ({ type: "listBuiltIns" }) as const satisfies BridgeEffect;

/** Reads the exercise index of the built-in pieces. */
export const readBuiltInIndex = () =>
  ({ type: "readBuiltInIndex" }) as const satisfies BridgeEffect;

/** Reads the MusicXML of a built-in piece, so that it can be shown. */
export const loadBuiltIn = (edition: Piece.Edition, pieceId: string) =>
  ({
    type: "loadBuiltIn",
    pieceId,
    file: edition.file,
  }) as const satisfies BridgeEffect;

/** Checks the connection to the assistant's server by listing its models. */
export const listAssistantModels = (assistant: Assistant, password: string) =>
  ({
    type: "listAssistantModels",
    server: serverOf(assistant, password),
  }) as const satisfies BridgeEffect;

/** Sends a prompt to the assistant. The reply comes back with the same request id. */
export const askAssistant = (
  assistant: Assistant,
  password: string,
  requestId: string,
  prompt: Prompt,
) =>
  ({
    type: "askAssistant",
    requestId,
    chat: {
      server: serverOf(assistant, password),
      model: assistant.model,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      format: Prompts.schema,
      options: { temperature: 0.1 },
    },
  }) as const satisfies BridgeEffect;

/** The stored MusicXML of a piece of the user's own, or the file of a built-in one, which is read only when it is needed. */
function scoreOf(piece: Piece.Piece): ScoreSource {
  return piece.edition !== undefined
    ? { kind: "BuiltInFile", file: piece.edition.file }
    : { kind: "Text", musicXml: piece.musicXml };
}

function serverOf(assistant: Assistant, password: string): AssistantServer {
  return {
    url: assistant.serverUrl.trim(),
    username: assistant.username,
    password,
  };
}

function encodeRecords(data: Bundle.Data): ReplacedRecords {
  return {
    pieces: data.pieces.map(Piece.encode),
    builtInChoices: data.builtInChoices.map(BuiltIn.encodeChoice),
    sections: data.sections.map(Section.encode),
    attempts: data.attempts.map(Attempt.encode),
    exercises: data.exercises.map(Exercise.encode),
    exerciseAttempts: data.exerciseAttempts.map(ExerciseAttempt.encode),
    scaleAttempts: data.scaleAttempts.map(ScaleAttempt.encode),
    sightReading:
      data.sightReading === undefined
        ? undefined
        : SightReading.encode(data.sightReading),
    scales: data.scales === undefined ? undefined : Scales.encode(data.scales),
    settings: Settings.encode(data.settings),
  };
}
