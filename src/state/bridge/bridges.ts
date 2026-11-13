/**
 * What the app asks of the platform's bridges: storage, MIDI, sound, files, scores, the built-in pieces, and the assistant.
 * Each platform implements these, and the effect runners call them.
 */
import type { Json } from "#core/json.ts";
import type { Posix } from "#core/time.ts";
import type { Connection } from "#state/assistant/status.ts";
import type { Declared } from "#state/library/declared.ts";
import type * as Midi from "#state/midi.ts";
import type { Beat } from "#state/play/timing.ts";
import type { Measure } from "#state/score/measure.ts";
import type {
  Click,
  ScheduledNote,
  ScheduledStep,
} from "#state/score/schedule.ts";
import type { Step } from "#state/score/step.ts";
import type { SoundOutput } from "#state/settings.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";

export type Bridges = StorageBridge &
  MidiBridge &
  SoundBridge &
  FilesBridge &
  ScoreBridge &
  BuiltInBridge &
  AssistantBridge;

/** Keeps the user's data on the device. Each method rejects with the reason when the data cannot be read or written. */
export type StorageBridge = {
  /** Reads everything stored, as it was stored. */
  loadStorage(): Promise<StoredRecords>;
  putRecord(store: Store, record: Json): Promise<void>;
  deleteRecords(store: Store, ids: readonly string[]): Promise<void>;
  /** Removes everything stored. */
  clearStorage(): Promise<void>;
  /** Replaces everything stored at once, so that a failure leaves the previous data in place. */
  replaceAll(records: ReplacedRecords): Promise<void>;
  /** Stores the assistant's password apart from the settings, or removes it. */
  putAssistantPassword(password: string | undefined): Promise<void>;
  /** Calls the listener when storage stops working for a reason of its own, such as another tab holding the database. */
  subscribeToStorageProblems(listener: (reason: string) => void): void;
};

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

/** Everything read from storage, before the app has checked it. */
export type StoredRecords = Readonly<{
  pieces: readonly unknown[];
  builtInChoices: readonly unknown[];
  sections: readonly unknown[];
  attempts: readonly unknown[];
  exercises: readonly unknown[];
  exerciseAttempts: readonly unknown[];
  scaleAttempts: readonly unknown[];
  analyses: readonly unknown[];
  sightReading: unknown;
  scales: unknown;
  settings: unknown;
  assistantPassword: unknown;
}>;

/** The encoded records that replace everything stored. The analyses are removed, since they can be worked out again. */
export type ReplacedRecords = Readonly<{
  pieces: readonly Json[];
  builtInChoices: readonly Json[];
  sections: readonly Json[];
  attempts: readonly Json[];
  exercises: readonly Json[];
  exerciseAttempts: readonly Json[];
  scaleAttempts: readonly Json[];
  sightReading: Json | undefined;
  scales: Json | undefined;
  settings: Json;
}>;

export type MidiBridge = {
  subscribeToMidi(listener: MidiListener): void;
  /** Listens to the input with the given id when it is connected, and otherwise to the first input connected. */
  selectMidiInput(id: string | undefined): void;
};

export type MidiListener = Readonly<{
  /** Called when devices are connected or disconnected, or when the input listened to changes. */
  changed: (state: Midi.State) => void;
  noteOn: (midi: number, at: Posix) => void;
  noteOff: (midi: number, at: Posix) => void;
}>;

export type SoundBridge = {
  /** Sounds notes right away. */
  playNotes(output: SoundOutput, notes: readonly ScheduledNote[]): void;
  /** Sounds a short timed run of steps without reporting its progress. */
  playSequence(output: SoundOutput, steps: readonly ScheduledStep[]): void;
  /** Stops the playback and silences every note of the built-in synthesizer. */
  stopSounds(): void;
  /** Stops any playback and starts the given one, reporting its progress to the listener. */
  startPlayback(playback: Playback, listener: PlaybackListener): void;
  /** Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played. */
  setPlaybackClicks(clicks: readonly Click[]): void;
  /** Stops any playback and clicks every beat until stopped, accenting the first beat of each measure. */
  startMetronome(beat: Beat): void;
  stopPlayback(): void;
};

/** A run of steps to play with the cursor following, along with any metronome clicks, repeated when `loop` is true. */
export type Playback = Readonly<{
  output: SoundOutput;
  loop: boolean;
  steps: readonly ScheduledStep[];
  clicks: readonly Click[];
}>;

export type PlaybackListener = Readonly<{
  /** Called once the sound starts, with the time at which the playback's timeline begins. */
  started: (origin: Posix) => void;
  /** Called as each step is heard, with the step's index in the score. */
  reached: (index: number) => void;
  ended: () => void;
}>;

export type FilesBridge = {
  /** Asks the user for score files and reads them, giving nothing when the user cancels. */
  pickScores(): Promise<PickedFiles>;
  /** Asks the user for a bundle file and reads its text, or `undefined` when the user cancels. */
  pickBundle(): Promise<string | undefined>;
  /** Offers text to the user as a file to save. */
  downloadFile(name: string, text: string): void;
  /** Reads the text a MusicXML score declares about itself. */
  readDeclarations(musicXml: string): Promise<Declared>;
};

/** The scores read from the files the user picked, and the files that could not be read, each with the reason. */
export type PickedFiles = Readonly<{
  scores: readonly PickedScore[];
  rejections: readonly Readonly<{ name: string; reason: string }>[];
}>;

export type PickedScore = Readonly<{
  name: string;
  musicXml: string;
  declared: Declared;
}>;

export type ScoreBridge = {
  /** Works out the steps and written measures of a score without showing it. */
  extractScore(score: ScoreSource): Promise<ExtractedScore>;
  /** Builds the MusicXML of an excerpt of a score. */
  buildExcerpt(score: ScoreSource, excerpt: ExcerptRequest): Promise<string>;
};

/**
 * A piece's score: the MusicXML of a piece the user added, or the file name of a built-in piece,
 * which is read only when it is needed.
 */
export type ScoreSource =
  | Readonly<{ kind: "Text"; musicXml: string }>
  | Readonly<{ kind: "BuiltInFile"; file: string }>;

export type ExtractedScore = Readonly<{
  steps: readonly Step[];
  measures: readonly Measure[];
}>;

/**
 * The measures at the given written positions, counted from 0 and inclusive, with the adaptations applied
 * and the given tempo, in quarter notes per minute, written as its only tempo.
 */
export type ExcerptRequest = Readonly<{
  firstMeasure: number;
  lastMeasure: number;
  adaptations: readonly Adaptation[];
  tempoBpm: number;
}>;

export type BuiltInBridge = {
  /** Reads the files that list the built-in pieces. */
  listBuiltIns(): Promise<BuiltInListing>;
  /** Reads the built-in pieces' exercise index, as shipped. */
  readBuiltInIndex(): Promise<unknown>;
  /** Reads the MusicXML of a built-in piece's file. */
  loadBuiltIn(file: string): Promise<string>;
};

/** The built-in pieces' manifest and collections as shipped, and their grades, or `undefined` when those cannot be read. */
export type BuiltInListing = Readonly<{
  entries: unknown;
  collections: unknown;
  grades: unknown;
}>;

export type AssistantBridge = {
  /** Checks the connection to the server by listing its models. */
  listAssistantModels(server: AssistantServer): Promise<Connection>;
  /** Sends a chat request and gives the text of the reply. */
  askAssistant(chat: ChatRequest): Promise<string>;
};

/** The user's language model server, with the credentials it asks for, if any. */
export type AssistantServer = Readonly<{
  url: string;
  username: string;
  password: string;
}>;

/** A chat with the assistant: the messages to send, the JSON schema the reply must follow, and the model's options. */
export type ChatRequest = Readonly<{
  server: AssistantServer;
  model: string;
  messages: readonly Readonly<{ role: "system" | "user"; content: string }>[];
  format: Json;
  options: Json;
}>;
