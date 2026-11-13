/**
 * The user's sight-reading level and options. The level is stored because it is the user's decision as much as the app's.
 */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import type { Posix } from "#core/time.ts";
import * as Level from "#state/sightReading/level.ts";

export type SightReading = Readonly<{
  level: number;
  levelSetAt: Posix;
  dailyGoal: number;
  tempoPreference: TempoPreference;
  sources: Sources;
  playOtherHand: boolean;
}>;

/** Whether exercises are played at a relaxed tempo or at the tempo the piece is written in. */
export type TempoPreference = "Relaxed" | "AsWritten";

export type Sources = "OwnPieces" | "OwnAndBuiltIn";

export const default_: SightReading = {
  level: Level.first,
  levelSetAt: 0,
  dailyGoal: 5,
  tempoPreference: "Relaxed",
  sources: "OwnAndBuiltIn",
  playOtherHand: true,
};

export function encode(sightReading: SightReading): Json {
  return {
    level: sightReading.level,
    levelSetAt: sightReading.levelSetAt,
    dailyGoal: sightReading.dailyGoal,
    tempoPreference: tempoToString(sightReading.tempoPreference),
    sources: sourcesToString(sightReading.sources),
    playOtherHand: sightReading.playOtherHand,
  };
}

function tempoToString(tempo: TempoPreference): string {
  switch (tempo) {
    case "Relaxed":
      return "relaxed";

    case "AsWritten":
      return "asWritten";
  }
}

const tempoDecoder: D.Decoder<TempoPreference> = D.andThen((value) => {
  switch (value) {
    case "relaxed":
      return D.succeed<TempoPreference>("Relaxed");

    case "asWritten":
      return D.succeed<TempoPreference>("AsWritten");

    default:
      return D.fail<TempoPreference>(`Unknown tempo preference: ${value}`);
  }
}, D.string);

function sourcesToString(sources: Sources): string {
  switch (sources) {
    case "OwnPieces":
      return "ownPieces";

    case "OwnAndBuiltIn":
      return "ownAndBuiltIn";
  }
}

const sourcesDecoder: D.Decoder<Sources> = D.andThen((value) => {
  switch (value) {
    case "ownPieces":
      return D.succeed<Sources>("OwnPieces");

    case "ownAndBuiltIn":
      return D.succeed<Sources>("OwnAndBuiltIn");

    default:
      return D.fail<Sources>(`Unknown sources: ${value}`);
  }
}, D.string);

/** Fields other than the level and the time it was set fall back to the defaults when absent. */
export const decoder: D.Decoder<SightReading> = D.combine<SightReading>({
  level: D.field("level", D.int),
  levelSetAt: D.field("levelSetAt", D.int),
  dailyGoal: optional("dailyGoal", D.int, default_.dailyGoal),
  tempoPreference: optional(
    "tempoPreference",
    tempoDecoder,
    default_.tempoPreference,
  ),
  sources: optional("sources", sourcesDecoder, default_.sources),
  playOtherHand: optional("playOtherHand", D.bool, default_.playOtherHand),
});

function optional<T>(
  name: string,
  valueDecoder: D.Decoder<T>,
  fallback: T,
): D.Decoder<T> {
  return D.andThen(
    (present) =>
      present === undefined ? D.succeed(fallback) : D.field(name, valueDecoder),
    D.maybe(D.field(name, D.value)),
  );
}
