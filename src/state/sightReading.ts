/**
 * The user's sight-reading level and options. The level is stored because it is the user's decision as much as the app's.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { lookup } from "#core/schema.ts";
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

const tempoSchema = lookup({
  relaxed: "Relaxed",
  asWritten: "AsWritten",
}) satisfies z.ZodType<TempoPreference>;

function sourcesToString(sources: Sources): string {
  switch (sources) {
    case "OwnPieces":
      return "ownPieces";

    case "OwnAndBuiltIn":
      return "ownAndBuiltIn";
  }
}

const sourcesSchema = lookup({
  ownPieces: "OwnPieces",
  ownAndBuiltIn: "OwnAndBuiltIn",
}) satisfies z.ZodType<Sources>;

/** Fields other than the level and the time it was set fall back to the defaults when absent. */
export const schema = z.object({
  level: z.int(),
  levelSetAt: z.int(),
  dailyGoal: z.int().default(default_.dailyGoal),
  tempoPreference: tempoSchema.default(default_.tempoPreference),
  sources: sourcesSchema.default(default_.sources),
  playOtherHand: z.boolean().default(default_.playOtherHand),
}) satisfies z.ZodType<SightReading>;
