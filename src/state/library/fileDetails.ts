/**
 * The details of a piece that its score file gives: the title, composer, and arranger it declares,
 * or failing that, the ones printed on its first page.
 */
import { sortBy } from "#core/compare.ts";
import { filterMap, member, partition } from "#core/list.ts";
import * as CreditText from "#state/library/creditText.ts";
import type { Credit, Declared } from "#state/library/declared.ts";

/** Each detail is empty when the file does not give it. */
export type FileDetails = Readonly<{
  title: string;
  composer: string;
  arranger: string;
}>;

export function fromDeclared(declared: Declared): FileDetails {
  const credits = declared.credits.filter((credit) => credit.page === 1);
  return {
    title: firstOf([
      meaningful(declared.workTitle),
      meaningful(declared.movementTitle),
      typedTitle(credits),
      printedTitle(credits),
    ]),
    composer: firstOf([
      ifPresent(creatorNamed("composer", declared), composerPart),
      ifPresent(typedLine("composer", credits), composerPart),
      printedComposer(credits),
    ]),
    arranger: firstOf([
      creatorNamed("arranger", declared),
      ifPresent(typedLine("arranger", credits), arrangerPart),
      creditedArranger(declared, credits),
    ]),
  };
}

function ifPresent<A, B>(
  value: A | undefined,
  change: (value: A) => B,
): B | undefined {
  return value === undefined ? undefined : change(value);
}

function firstOf(candidates: readonly (string | undefined)[]): string {
  return (
    filterMap((candidate) => candidate, candidates).filter(
      (candidate) => candidate !== "",
    )[0] ?? ""
  );
}

function meaningful(text: string): string | undefined {
  return CreditText.isPlaceholder(text) ? undefined : text.trim();
}

function creatorNamed(role: string, declared: Declared): string | undefined {
  return filterMap(
    (creator) => meaningful(creator.name),
    declared.creators.filter((creator) => creator.role === role),
  )[0];
}

/** The first line of the credit the file marks with the given role. */
function typedLine(
  role: string,
  credits: readonly Credit[],
): string | undefined {
  return filterMap(
    firstLine,
    credits.filter((credit) => member(role, credit.types)),
  )[0];
}

function firstLine(credit: Credit): string | undefined {
  return credit.lines.filter((line) => !CreditText.isRoleLine(line))[0];
}

function typedTitle(credits: readonly Credit[]): string | undefined {
  return ifPresent(typedLine("title", credits), (title) =>
    withCatalogueNumber(typedLine("subtitle", credits), title),
  );
}

/**
 * The title printed without a stated role: the largest centered text, or the topmost of several
 * the same size, with a catalogue number printed beneath it added.
 */
function printedTitle(credits: readonly Credit[]): string | undefined {
  const centered = filterMap(
    firstLine,
    sortBy(
      (credit) => [-(credit.fontSize ?? 0), -(credit.defaultY ?? 0)],
      credits.filter(
        (credit) => credit.types.length === 0 && !isSideAligned(credit),
      ),
    ),
  );
  const [catalogueNumbers, others] = partition(
    CreditText.isCatalogueNumber,
    centered,
  );
  return ifPresent(
    others.filter((line) => CreditText.arrangement(line) === undefined)[0],
    (title) => withCatalogueNumber(catalogueNumbers[0], title),
  );
}

function withCatalogueNumber(
  subtitle: string | undefined,
  title: string,
): string {
  if (subtitle === undefined) return title;
  return CreditText.isCatalogueNumber(subtitle) &&
    !title.toLowerCase().includes(subtitle.toLowerCase())
    ? `${title}, ${subtitle}`
    : title;
}

function isSideAligned(credit: Credit): boolean {
  return credit.justify === "right" || credit.justify === "left";
}

/**
 * The composer printed without a stated role: the topmost right-aligned name, as notation
 * software places it.
 */
function printedComposer(credits: readonly Credit[]): string | undefined {
  return filterMap(
    firstLine,
    sortBy(
      (credit) => -(credit.defaultY ?? 0),
      credits.filter(
        (credit) => credit.types.length === 0 && credit.justify === "right",
      ),
    ),
  )
    .filter((line) => !CreditText.isCatalogueNumber(line))
    .map(composerPart)
    .filter((name) => name !== "")[0];
}

function composerPart(line: string): string {
  return CreditText.cleanName(CreditText.arrangement(line)?.before ?? line);
}

function arrangerPart(line: string): string {
  return CreditText.arrangement(line)?.arranger ?? line;
}

/** An arranger credited anywhere in the text, as in "arr. J. Smith". */
function creditedArranger(
  declared: Declared,
  credits: readonly Credit[],
): string | undefined {
  return filterMap(CreditText.arrangement, [
    ...declared.creators.map((creator) => creator.name),
    ...credits.flatMap((credit) => credit.lines),
  ])[0]?.arranger;
}
