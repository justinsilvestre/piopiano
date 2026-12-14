/** Preferences that apply across pieces. */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import * as HomeList from "#state/library/homeList.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as Assistant from "#state/settings/assistant.ts";
import * as PieceMode from "#state/settings/pieceMode.ts";

/**
 * `playOtherHand` is whether the app plays the hand the user is not practicing, in Learn and Perform modes.
 * `homeList` is the list Home shows the user's pieces in, and `suggestionGrade` the grade of the pieces Home suggests.
 * `pieceMode` is the mode the user last chose on a piece page.
 */
export type Settings = Readonly<{
  soundOutput: SoundOutput;
  preferredInputs: readonly string[];
  hearOwnNotes: boolean;
  playOtherHand: boolean;
  appearance: Appearance;
  assistant: Assistant.Assistant;
  homeList: HomeList.HomeList;
  suggestionGrade: SuggestionGrade;
  noteColors: NoteColors.NoteColors;
  pieceMode: PieceMode.PieceMode;
}>;

/** Either the grade the app works out from the user's progress, or one the user chose, from 0 (Initial) up. */
export type SuggestionGrade =
  | { kind: "WorkedOut" }
  | { kind: "ChosenGrade"; value: number };

export type SoundOutput =
  | { kind: "BuiltInSynth" }
  | { kind: "MidiOutput"; value: string };

export type Appearance = "System" | "Light" | "Dark";

export const default_: Settings = {
  soundOutput: { kind: "BuiltInSynth" },
  preferredInputs: [],
  hearOwnNotes: false,
  playOtherHand: true,
  appearance: "System",
  assistant: Assistant.default_,
  homeList: "RecentlyPracticed",
  suggestionGrade: { kind: "WorkedOut" },
  noteColors: NoteColors.default_,
  pieceMode: PieceMode.default_,
};

/** Puts an input first among the ones the user prefers. */
export function preferInput(name: string, settings: Settings): Settings {
  return {
    ...settings,
    preferredInputs: [
      name,
      ...settings.preferredInputs.filter((input) => input !== name),
    ],
  };
}

export function encode(settings: Settings): Json {
  return {
    soundOutput:
      settings.soundOutput.kind === "BuiltInSynth"
        ? "synth"
        : `midi:${settings.soundOutput.value}`,
    preferredInputs: [...settings.preferredInputs],
    hearOwnNotes: settings.hearOwnNotes,
    playOtherHand: settings.playOtherHand,
    appearance: appearanceToString(settings.appearance),
    assistant: Assistant.encode(settings.assistant),
    homeList: HomeList.encode(settings.homeList),
    suggestionGrade: encodeSuggestionGrade(settings.suggestionGrade),
    noteColors: NoteColors.encode(settings.noteColors),
    pieceMode: PieceMode.encode(settings.pieceMode),
  };
}

/** Settings stored before a field existed, or with a value no longer known, read that field as its default. */
export const schema = z.object({
  soundOutput: z.string().transform(soundOutputFromString),
  preferredInputs: z.array(z.string()).catch([]),
  hearOwnNotes: z.boolean(),
  playOtherHand: z.boolean().catch(default_.playOtherHand),
  appearance: z.string().transform(appearanceFromString),
  assistant: Assistant.schema.catch(Assistant.default_),
  homeList: HomeList.schema.catch(default_.homeList),
  suggestionGrade: suggestionGradeSchema().catch({ kind: "WorkedOut" }),
  noteColors: NoteColors.schema.catch(NoteColors.default_),
  pieceMode: PieceMode.schema.catch(PieceMode.default_),
}) satisfies z.ZodType<Settings>;

/** A chosen grade is stored as its number, and the worked-out grade as "worked out". */
function encodeSuggestionGrade(suggestionGrade: SuggestionGrade): Json {
  return suggestionGrade.kind === "WorkedOut"
    ? "worked out"
    : suggestionGrade.value;
}

function suggestionGradeSchema() {
  return z.union([
    z
      .int()
      .transform((value): SuggestionGrade => ({ kind: "ChosenGrade", value })),
    z.unknown().transform((): SuggestionGrade => ({ kind: "WorkedOut" })),
  ]);
}

function soundOutputFromString(value: string): SoundOutput {
  return value.startsWith("midi:")
    ? { kind: "MidiOutput", value: value.slice(5) }
    : { kind: "BuiltInSynth" };
}

function appearanceToString(appearance: Appearance): string {
  switch (appearance) {
    case "System":
      return "system";
    case "Light":
      return "light";
    case "Dark":
      return "dark";
  }
}

function appearanceFromString(value: string): Appearance {
  switch (value) {
    case "light":
      return "Light";
    case "dark":
      return "Dark";
    default:
      return "System";
  }
}
