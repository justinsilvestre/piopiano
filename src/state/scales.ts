/**
 * The user's scales level and options, stored once the user has chosen a level.
 * The level is an `Int` from 0 (Initial) to 8, independent of the sight-reading level.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import type { Posix } from "#core/time.ts";

/**
 * `levelSetAt` is when the level was last chosen or changed, which decides which record wins when bundles are merged.
 * `dailyGoal` is no longer used, and is kept only so that stored records stay valid.
 */
export type Scales = Readonly<{
  level: number;
  levelSetAt: Posix;
  dailyGoal: number;
}>;

export const defaultDailyGoal = 3;

export function encode(scales: Scales): Json {
  return {
    level: scales.level,
    levelSetAt: scales.levelSetAt,
    dailyGoal: scales.dailyGoal,
  };
}

/** A record without a daily goal decodes with the default one. */
export const schema = z.object({
  level: z.int(),
  levelSetAt: z.int(),
  dailyGoal: z.int().catch(defaultDailyGoal),
}) satisfies z.ZodType<Scales>;
