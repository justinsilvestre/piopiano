/** The messages exchanged with Elm over its two ports, mirrored by `Bridge.Outgoing` and `Bridge.Incoming`. */

export type Flags = {
  seed: number;
  now: number;
  midiSupported: boolean;
  isDev: boolean;
};

import type { Adaptation } from "#web/excerpt.ts";
import type { WrittenMeasure } from "#web/score-measures.ts";
import type { Step } from "#web/score-steps.ts";

export type StoreName =
  | "pieces"
  | "builtInChoices"
  | "sections"
  | "attempts"
  | "exercises"
  | "exerciseAttempts"
  | "scaleAttempts"
  | "analyses"
  | "sightReading"
  | "scales"
  | "settings";

export type ScheduledNote = { midi: number; duration: number };
export type ScheduledStep = {
  index: number;
  at: number;
  notes: ScheduledNote[];
};
/** A metronome click, at a time in seconds from the start of playback. */
export type Click = { at: number; accented: boolean };

/**
 * A piece's score: the MusicXML of a piece the user added, or the file name of a built-in piece,
 * which is fetched only when it is needed.
 */
export type ScoreSource =
  | { kind: "text"; musicXml: string }
  | { kind: "builtIn"; file: string };

/** Either the built-in synthesizer or a MIDI output, written as "synth" or "midi:<id>". */
export type OutputName = string;

/** The user's language model server, with the credentials it asks for, if any. */
export type AssistantServer = {
  url: string;
  username: string;
  password: string;
};

export type ChatRequest = {
  tag: "assistant/chat";
  requestId: string;
  server: AssistantServer;
  model: string;
  messages: { role: "system" | "user"; content: string }[];
  format: unknown;
  options: Record<string, unknown>;
};

export type Outgoing =
  | { tag: "storage/load" }
  | { tag: "storage/put"; store: StoreName; record: Record<string, unknown> }
  | { tag: "storage/delete"; store: StoreName; ids: string[] }
  | { tag: "storage/clear" }
  | { tag: "storage/putAssistantPassword"; password: string | null }
  | {
      tag: "storage/replaceAll";
      pieces: Record<string, unknown>[];
      builtInChoices: Record<string, unknown>[];
      sections: Record<string, unknown>[];
      attempts: Record<string, unknown>[];
      exercises: Record<string, unknown>[];
      exerciseAttempts: Record<string, unknown>[];
      scaleAttempts: Record<string, unknown>[];
      sightReading: Record<string, unknown> | null;
      scales: Record<string, unknown> | null;
      settings: Record<string, unknown>;
    }
  | { tag: "midi/selectInput"; id: string | null }
  | { tag: "sound/play"; output: OutputName; notes: ScheduledNote[] }
  | { tag: "sound/sequence"; output: OutputName; steps: ScheduledStep[] }
  | { tag: "sound/stopAll" }
  | {
      tag: "playback/start";
      output: OutputName;
      loop: boolean;
      steps: ScheduledStep[];
      clicks: Click[];
    }
  | { tag: "playback/stop" }
  /** Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played. */
  | { tag: "playback/clicks"; clicks: Click[] }
  /** Clicks every beat until playback stops, accenting the first beat of each measure. */
  | { tag: "metronome/start"; beatSeconds: number; beatsPerMeasure: number }
  | { tag: "files/pickScores" }
  | { tag: "files/pickBundle" }
  | { tag: "files/download"; name: string; text: string }
  | { tag: "files/readDeclarations"; pieceId: string; musicXml: string }
  | { tag: "score/extract"; pieceId: string; score: ScoreSource }
  | { tag: "builtIn/list" }
  | { tag: "builtIn/readIndex" }
  | { tag: "builtIn/load"; pieceId: string; file: string }
  | { tag: "assistant/listModels"; server: AssistantServer }
  | ChatRequest
  /** Builds a sight-reading excerpt. Measures are written positions in the part, from 0, inclusive; the tempo is in quarter notes per minute. */
  | {
      tag: "excerpt/build";
      requestId: string;
      score: ScoreSource;
      firstMeasure: number;
      lastMeasure: number;
      adaptations: Adaptation[];
      tempoBpm: number;
    };

export type Device = { id: string; name: string };

export type MidiState = {
  supported: boolean;
  inputs: Device[];
  outputs: Device[];
  activeInputId: string | null;
  error: string | null;
};

/** A block of text printed on a page of the score, with its role when the file states one. */
export type DeclaredCredit = {
  types: string[];
  lines: string[];
  fontSize: number | null;
  justify: string | null;
  defaultY: number | null;
  page: number;
};

/** The text a score file declares about itself, each field empty when absent. */
export type Declarations = {
  workTitle: string;
  workNumber: string;
  movementTitle: string;
  movementNumber: string;
  creators: { type: string; text: string }[];
  rights: string[];
  credits: DeclaredCredit[];
};

export type PickedScore = {
  name: string;
  musicXml: string;
  declarations: Declarations;
};

export type Incoming =
  | {
      tag: "storage/loaded";
      pieces: unknown[];
      builtInChoices: unknown[];
      sections: unknown[];
      attempts: unknown[];
      exercises: unknown[];
      exerciseAttempts: unknown[];
      scaleAttempts: unknown[];
      analyses: unknown[];
      sightReading: unknown | null;
      scales: unknown | null;
      settings: unknown | null;
      assistantPassword: string | null;
    }
  | { tag: "storage/error"; message: string }
  /** The entries of the built-in manifest, their collections, and the pieces' shipped grades (null when these cannot be read), decoded in Elm. */
  | {
      tag: "builtIn/listed";
      entries: unknown[];
      collections: unknown[];
      grades: unknown | null;
    }
  /** The built-in pieces' exercise index, decoded in Elm. */
  | { tag: "builtIn/indexRead"; index: unknown }
  | { tag: "builtIn/indexFailed"; reason: string }
  | { tag: "builtIn/listFailed"; reason: string }
  | { tag: "builtIn/loaded"; pieceId: string; musicXml: string }
  | { tag: "builtIn/loadFailed"; pieceId: string; reason: string }
  | ({ tag: "midi/state" } & MidiState)
  | { tag: "midi/noteOn"; midi: number; velocity: number; at: number }
  | { tag: "midi/noteOff"; midi: number; at: number }
  /** Playback has begun; `originMs` is the wall-clock time, as from `Date.now()`, at which its timeline starts. */
  | { tag: "playback/started"; originMs: number }
  | { tag: "playback/position"; index: number }
  | { tag: "playback/ended" }
  | { tag: "files/scores"; files: PickedScore[] }
  | { tag: "files/rejected"; name: string; reason: string }
  | { tag: "files/bundle"; text: string }
  | { tag: "files/declarations"; pieceId: string; declarations: Declarations }
  | {
      tag: "score/extracted";
      pieceId: string;
      steps: Step[];
      measures: WrittenMeasure[];
    }
  | { tag: "score/extractFailed"; pieceId: string; reason: string }
  | { tag: "assistant/connection"; status: "reachable"; models: string[] }
  | { tag: "assistant/connection"; status: "unreachable"; reason: string }
  | { tag: "assistant/connection"; status: "refused" }
  | { tag: "assistant/reply"; requestId: string; content: string }
  | { tag: "assistant/failed"; requestId: string; reason: string }
  | { tag: "excerpt/built"; requestId: string; musicXml: string }
  | { tag: "excerpt/failed"; requestId: string; reason: string };

export type ElmApp = {
  ports: {
    send: { subscribe(handler: (message: Outgoing) => void): void };
    receive: { send(message: Incoming): void };
  };
};

/** A bridge handles some of the outgoing messages and may send incoming ones. */
export type Bridge = {
  handle(message: Outgoing): boolean | Promise<boolean>;
};

export type Emit = (message: Incoming) => void;
