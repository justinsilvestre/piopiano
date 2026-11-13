/**
 * Reads the assistant's reply and checks each detail before the app uses it. A detail that fails a
 * check is left out, never corrected.
 */

import { z } from "zod";
import { words } from "#core/basics.ts";
import { ok, type Result } from "#core/result.ts";
import { maybe, parseJson } from "#core/schema.ts";
import * as Words from "#state/assistant/words.ts";
import * as CreditText from "#state/library/creditText.ts";
import type { Source } from "#state/library/detail.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";

export type Proposal<A> = Readonly<{
  value: A;
  source: Source;
}>;

export type Proposals = Readonly<{
  title: Proposal<string> | undefined;
  composer: Proposal<string> | undefined;
  arranger: Proposal<string> | undefined;
  genre: Proposal<Genre.Genre> | undefined;
  period: Proposal<Period.Period> | undefined;
}>;

/**
 * What the checks need to know about the piece: the title it has now, the title its file declares,
 * and the file's rights lines.
 */
export type Context = Readonly<{
  title: string;
  fileTitle: string;
  rights: readonly string[];
}>;

/** Reads the reply's JSON text, keeping only the details that pass the checks. */
export function read(
  context: Context,
  content: string,
): Result<string, Proposals> {
  const decoded = parseJson(replySchema, content);
  return decoded.ok ? ok(check(context, decoded.value)) : decoded;
}

/** A detail as the assistant gave it, before any checks. */
type Raw = Readonly<{ value: string; source: Source }>;

type RawReply = Readonly<{
  title: Raw | undefined;
  composer: Raw | undefined;
  arranger: Raw | undefined;
  genre: Raw | undefined;
  period: Raw | undefined;
}>;

/** A reply that is not an object holds no details. */
const replySchema = z
  .object({
    title: rawSchema(),
    composer: rawSchema(),
    arranger: rawSchema(),
    genre: rawSchema(),
    period: rawSchema(),
  })
  .catch({
    title: undefined,
    composer: undefined,
    arranger: undefined,
    genre: undefined,
    period: undefined,
  }) satisfies z.ZodType<RawReply>;

/** A detail with a value. A value without a source is treated as the least certain kind. */
function rawSchema() {
  return maybe(
    z.object({ value: z.string(), source: maybe(z.string()) }).transform(
      ({ value, source }): Raw => ({
        value,
        source: sourceFrom(source),
      }),
    ),
  );
}

function sourceFrom(source: string | undefined): Source {
  switch (source) {
    case "file":
      return "FromFile";
    case "file name":
      return "FromFileName";
    default:
      return "FromKnownWork";
  }
}

function check(context: Context, raw: RawReply): Proposals {
  const plainTitle = plainText(150, raw.title);
  const title =
    plainTitle && keepsCatalogueNumbers(context.fileTitle, plainTitle);

  const genre = raw.genre && parsed(Genre.fromLabel, raw.genre);

  const isClassical = genre === undefined || genre.value === "Classical";

  const composer = plainText(100, raw.composer);
  const arranger = plainText(100, raw.arranger);

  return {
    title,
    composer:
      composer &&
      notRightsHolder(context.rights, composer) &&
      hasBasis([context.title, ...(title ? [title.value] : [])], composer),
    arranger: arranger && notRightsHolder(context.rights, arranger),
    genre,
    period:
      isClassical && raw.period
        ? parsed(Period.fromLabel, raw.period)
        : undefined,
  };
}

/** Accepts a single line of ordinary text of reasonable length that is not a placeholder. */
function plainText(
  limit: number,
  raw: Raw | undefined,
): Proposal<string> | undefined {
  if (raw === undefined) return undefined;
  const value = words([...raw.value].map(spaceFor).join("")).join(" ");
  if (
    value === "" ||
    value.length > limit ||
    [...value].some((char) => "<>{}[]\\|".includes(char)) ||
    value.includes("://") ||
    CreditText.isPlaceholder(value)
  )
    return undefined;
  return { value, source: raw.source };
}

function spaceFor(char: string): string {
  return char === " " || char === " " ? " " : char;
}

function parsed<A>(
  fromLabel: (text: string) => A | undefined,
  raw: Raw,
): Proposal<A> | undefined {
  const value = fromLabel(raw.value);
  return value === undefined ? undefined : { value, source: raw.source };
}

function keepsCatalogueNumbers(
  fileTitle: string,
  proposal: Proposal<string>,
): Proposal<string> | undefined {
  const kept = Words.catalogueNumbers(proposal.value);
  return Words.catalogueNumbers(fileTitle).every((number) =>
    kept.includes(number),
  )
    ? proposal
    : undefined;
}

function notRightsHolder(
  rights: readonly string[],
  proposal: Proposal<string>,
): Proposal<string> | undefined {
  const name = Words.words(proposal.value).join(" ");
  return rights.some((line) => Words.words(line).join(" ").includes(name))
    ? undefined
    : proposal;
}

/**
 * Drops a composer the assistant knows only from recognizing the work when a title names nothing
 * but a common form, such as "Prelude in E minor".
 */
function hasBasis(
  titles: readonly string[],
  proposal: Proposal<string>,
): Proposal<string> | undefined {
  return proposal.source === "FromKnownWork" &&
    titles.some(Words.isGenericTitle)
    ? undefined
    : proposal;
}
