/** The messages exchanged with Elm over its two ports, mirrored by `Bridge.Outgoing` and `Bridge.Incoming`. */

export type Flags = { seed: number; now: number; midiSupported: boolean };

export type StoreName = "pieces" | "sections" | "attempts" | "settings";

export type ScheduledNote = { midi: number; duration: number };
export type ScheduledStep = {
  index: number;
  at: number;
  notes: ScheduledNote[];
};
/** A metronome click, at a time in seconds from the start of playback. */
export type Click = { at: number; accented: boolean };

/** Either the built-in synthesizer or a MIDI output, written as "synth" or "midi:<id>". */
export type OutputName = string;

export type Outgoing =
  | { tag: "storage/load" }
  | { tag: "storage/put"; store: StoreName; record: Record<string, unknown> }
  | { tag: "storage/delete"; store: StoreName; ids: string[] }
  | { tag: "storage/clear" }
  | {
      tag: "storage/replaceAll";
      pieces: Record<string, unknown>[];
      sections: Record<string, unknown>[];
      attempts: Record<string, unknown>[];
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
  | { tag: "files/pickScores" }
  | { tag: "files/pickBundle" }
  | { tag: "files/download"; name: string; text: string };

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
      sections: unknown[];
      attempts: unknown[];
      settings: unknown | null;
    }
  | { tag: "storage/error"; message: string }
  | ({ tag: "midi/state" } & MidiState)
  | { tag: "midi/noteOn"; midi: number; velocity: number; at: number }
  | { tag: "midi/noteOff"; midi: number; at: number }
  | { tag: "playback/position"; index: number }
  | { tag: "playback/ended" }
  | { tag: "files/scores"; files: PickedScore[] }
  | { tag: "files/rejected"; name: string; reason: string }
  | { tag: "files/bundle"; text: string };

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
