/** Preferences that apply across pieces. */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import * as HomeList from "#state/library/homeList.ts";
import * as Assistant from "#state/settings/assistant.ts";

/** `homeList` is the list Home shows the user's pieces in, and `suggestionGrade` the grade of the pieces Home suggests. */
export type Settings = Readonly<{
  soundOutput: SoundOutput;
  preferredInputs: readonly string[];
  hearOwnNotes: boolean;
  appearance: Appearance;
  assistant: Assistant.Assistant;
  homeList: HomeList.HomeList;
  suggestionGrade: SuggestionGrade;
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
  appearance: "System",
  assistant: Assistant.default_,
  homeList: "RecentlyPracticed",
  suggestionGrade: { kind: "WorkedOut" },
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
    appearance: appearanceToString(settings.appearance),
    assistant: Assistant.encode(settings.assistant),
    homeList: HomeList.encode(settings.homeList),
    suggestionGrade: encodeSuggestionGrade(settings.suggestionGrade),
  };
}

/** Settings stored before a field existed, or with a value no longer known, read that field as its default. */
export const decoder: D.Decoder<Settings> = D.combine<Settings>({
  soundOutput: D.field("soundOutput", D.map(soundOutputFromString, D.string)),
  preferredInputs: withDefault<readonly string[]>(
    [],
    D.field("preferredInputs", D.list(D.string)),
  ),
  hearOwnNotes: D.field("hearOwnNotes", D.bool),
  appearance: D.field("appearance", D.map(appearanceFromString, D.string)),
  assistant: withDefault(
    Assistant.default_,
    D.field("assistant", Assistant.decoder),
  ),
  homeList: withDefault(
    default_.homeList,
    D.field("homeList", HomeList.decoder),
  ),
  suggestionGrade: withDefault<SuggestionGrade>(
    { kind: "WorkedOut" },
    D.field("suggestionGrade", suggestionGradeDecoder()),
  ),
});

function withDefault<A>(value: A, valueDecoder: D.Decoder<A>): D.Decoder<A> {
  return D.oneOf([valueDecoder, D.succeed(value)]);
}

/** A chosen grade is stored as its number, and the worked-out grade as "worked out". */
function encodeSuggestionGrade(suggestionGrade: SuggestionGrade): Json {
  return suggestionGrade.kind === "WorkedOut"
    ? "worked out"
    : suggestionGrade.value;
}

function suggestionGradeDecoder(): D.Decoder<SuggestionGrade> {
  return D.oneOf<SuggestionGrade>([
    D.map((value: number) => ({ kind: "ChosenGrade", value }), D.int),
    D.succeed({ kind: "WorkedOut" }),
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
