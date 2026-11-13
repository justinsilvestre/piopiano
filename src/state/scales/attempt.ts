/**
 * One run of a scale or arpeggio, played from memory or, for `FromScore`, from its score.
 * Standing, the offers of the day, and level-check verdicts are worked out from these records.
 * `timing` is `undefined` when no note was played correctly, since there is then nothing to time.
 * `level` is the scales level the attempt was played at, and `tempoBpm` the beats per minute of the click.
 */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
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

export const decoder: D.Decoder<Attempt> = D.combine<Attempt>({
  id: D.field("id", D.string),
  itemId: D.field("itemId", D.string),
  kind: D.field("kind", kindDecoder()),
  level: D.field("level", D.int),
  notes: D.field("notes", D.float),
  timing: D.maybe(D.field("timing", D.float)),
  flow: D.field("flow", D.float),
  tempoBpm: D.field("tempoBpm", D.int),
  startedAt: D.field("startedAt", D.int),
  durationMs: D.field("durationMs", D.int),
});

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

function kindDecoder(): D.Decoder<Kind> {
  return D.andThen((value: string): D.Decoder<Kind> => {
    switch (value) {
      case "daily":
        return D.succeed("Daily");
      case "again":
        return D.succeed("Again");
      case "levelCheck":
        return D.succeed("LevelCheck");
      case "practice":
        return D.succeed("Practice");
      case "fromScore":
        return D.succeed("FromScore");
      default:
        return D.fail(`Unknown kind: ${value}`);
    }
  }, D.string);
}
