/** The details of a piece the assistant can fill in, and where it found each one. */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { filterMap } from "#core/list.ts";
import { lookup } from "#core/schema.ts";

export type Detail = "Title" | "Composer" | "Arranger" | "Genre" | "Period";

export type Source = "FromFile" | "FromFileName" | "FromKnownWork";

/** A detail the assistant filled in, which the user has not yet reviewed. */
export type Filled = Readonly<{
  detail: Detail;
  source: Source;
}>;

function label(detail: Detail): string {
  switch (detail) {
    case "Title":
      return "title";
    case "Composer":
      return "composer";
    case "Arranger":
      return "arranger";
    case "Genre":
      return "genre";
    case "Period":
      return "period";
  }
}

/** Where a detail came from, as the user reads it: "from the file name". */
export function describeSource(source: Source): string {
  switch (source) {
    case "FromFile":
      return "from the file";
    case "FromFileName":
      return "from the file name";
    case "FromKnownWork":
      return "from its knowledge of the work";
  }
}

/**
 * Says which details the assistant filled in, grouped by where they came from:
 * "composer, genre, and period from its knowledge of the work".
 */
export function describeFilled(filled: readonly Filled[]): string {
  const sources: readonly Source[] = [
    "FromFile",
    "FromFileName",
    "FromKnownWork",
  ];
  return filterMap((source) => {
    const entries = filled.filter((entry) => entry.source === source);
    if (entries.length === 0) return undefined;
    return `${listed(entries.map((entry) => label(entry.detail)))} ${describeSource(source)}`;
  }, sources).join("; ");
}

function listed(items: readonly string[]): string {
  const [first, second] = items;
  if (first === undefined) return "";
  if (second === undefined) return first;
  if (items.length === 2) return `${first} and ${second}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export function encode(filled: Filled): Json {
  return {
    detail: label(filled.detail),
    source: sourceKey(filled.source),
  };
}

export const schema = z.object({
  detail: lookup({
    title: "Title",
    composer: "Composer",
    arranger: "Arranger",
    genre: "Genre",
    period: "Period",
  }),
  source: lookup({
    file: "FromFile",
    "file name": "FromFileName",
    "known work": "FromKnownWork",
  }),
}) satisfies z.ZodType<Filled>;

function sourceKey(source: Source): string {
  switch (source) {
    case "FromFile":
      return "file";
    case "FromFileName":
      return "file name";
    case "FromKnownWork":
      return "known work";
  }
}
