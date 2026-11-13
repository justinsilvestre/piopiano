/**
 * One run of a scale or arpeggio, played from memory or, for `FromScore`, from its score.
 * Standing, the offers of the day, and level-check verdicts are worked out from these records.
 * `timing` is `undefined` when no note was played correctly, since there is then nothing to time.
 * `level` is the scales level the attempt was played at, and `tempoBpm` the beats per minute of the click.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { float, lookup, maybe } from "#core/schema.ts";
import type { Posix } from "#core/time.ts";

export type Attempt = Readonly<{
  id: string;
  itemId: string;
  kind: Kind;
  level: number;
  notes: number;
  timing: number | undefined;
  flow: number;
  tempoBpm: number;
  startedAt: Posix;
  durationMs: number;
}>;

/** Why the item was played: as part of a daily set, which only older records hold, again after its score was shown, in a level check, in a practice sitting of the one item, or through to the end from its score. */
export type Kind = "Daily" | "Again" | "LevelCheck" | "Practice" | "FromScore";

export function encode(attempt: Attempt): Json {
  return {
    id: attempt.id,
    itemId: attempt.itemId,
    kind: kindToString(attempt.kind),
    level: attempt.level,
    notes: attempt.notes,
    flow: attempt.flow,
    tempoBpm: attempt.tempoBpm,
    startedAt: attempt.startedAt,
    durationMs: attempt.durationMs,
    ...(attempt.timing === undefined ? {} : { timing: attempt.timing }),
  };
}

export const schema = z.object({
  id: z.string(),
  itemId: z.string(),
  kind: lookup({
    daily: "Daily",
    again: "Again",
    levelCheck: "LevelCheck",
    practice: "Practice",
    fromScore: "FromScore",
  }),
  level: z.int(),
  notes: float,
  timing: maybe(float),
  flow: float,
  tempoBpm: z.int(),
  startedAt: z.int(),
  durationMs: z.int(),
}) satisfies z.ZodType<Attempt>;

function kindToString(kind: Kind): string {
  switch (kind) {
    case "Daily":
      return "daily";
    case "Again":
      return "again";
    case "LevelCheck":
      return "levelCheck";
    case "Practice":
      return "practice";
    case "FromScore":
      return "fromScore";
  }
}
