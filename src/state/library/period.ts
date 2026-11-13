/** The period of a classical piece, chosen from a fixed list. */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";

export type Period = "Baroque" | "ClassicalPeriod" | "Romantic" | "Modern";

export const all: readonly Period[] = [
  "Baroque",
  "ClassicalPeriod",
  "Romantic",
  "Modern",
];

export function label(period: Period): string {
  switch (period) {
    case "Baroque":
      return "Baroque";
    case "ClassicalPeriod":
      return "Classical";
    case "Romantic":
      return "Romantic";
    case "Modern":
      return "Modern";
  }
}

/** The label with the years the period lasted until, for choosing one. */
function describePeriod(period: Period): string {
  switch (period) {
    case "Baroque":
      return "Baroque (until about 1750)";
    case "ClassicalPeriod":
      return "Classical (until about 1820)";
    case "Romantic":
      return "Romantic (until about 1900)";
    case "Modern":
      return "Modern";
  }
}

/** The periods to choose from, each with the years it lasted until, after an entry for none with the given label. */
export function choices(
  noneLabel: string,
): readonly (readonly [string, Period | undefined])[] {
  return [
    [noneLabel, undefined],
    ...all.map((period) => [describePeriod(period), period] as const),
  ];
}

/** Reads a period from its label, as the user and the assistant see it. */
export function fromLabel(text: string): Period | undefined {
  return all.filter((period) => label(period) === text)[0];
}

export function encode(period: Period): Json {
  return label(period);
}

export const decoder: D.Decoder<Period> = D.andThen((text: string) => {
  const period = fromLabel(text);
  return period === undefined
    ? D.fail<Period>("unknown period")
    : D.succeed(period);
}, D.string);
