/** The chips that narrow the library, one choice per facet, and the words shown on and around them. */
import { idiv, remainderBy } from "#core/basics.ts";
import * as Composer from "#state/library/composer.ts";
import type { Facet, Selection, Source } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import type { Genre } from "#state/library/genre.ts";
import * as GenreModule from "#state/library/genre.ts";
import type { Period } from "#state/library/period.ts";
import * as PeriodModule from "#state/library/period.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

/** A chip in one of the facets. `SourceChip` with no source is the Pieces facet's "All". */
export type Chip =
  | { kind: "SourceChip"; value: Source | undefined }
  | { kind: "GradeChip"; value: number }
  | { kind: "PeriodChip"; value: Period }
  | { kind: "GenreChip"; value: Genre }
  | { kind: "ComposerChip"; value: string };

/** Selects the chip in place of any other choice in its facet, or clears the facet when the chip is already selected. */
export function choose(chip: Chip, selection: Selection): Selection {
  if (isChosen(chip, selection)) return Facets.clear(facet(chip), selection);
  return select(chip, selection);
}

function select(chip: Chip, selection: Selection): Selection {
  switch (chip.kind) {
    case "SourceChip":
      return { ...selection, source: chip.value };
    case "GradeChip":
      return { ...selection, grade: chip.value };
    case "PeriodChip":
      return { ...selection, period: chip.value };
    case "GenreChip":
      return { ...selection, genre: chip.value };
    case "ComposerChip":
      return { ...selection, composer: chip.value };
  }
}

export function isChosen(chip: Chip, selection: Selection): boolean {
  switch (chip.kind) {
    case "SourceChip":
      return selection.source === chip.value;
    case "GradeChip":
      return selection.grade === chip.value;
    case "PeriodChip":
      return selection.period === chip.value;
    case "GenreChip":
      return selection.genre === chip.value;
    case "ComposerChip":
      return selection.composer === chip.value;
  }
}

function facet(chip: Chip): Facet {
  switch (chip.kind) {
    case "SourceChip":
      return "SourceFacet";
    case "GradeChip":
      return "GradeFacet";
    case "PeriodChip":
      return "PeriodFacet";
    case "GenreChip":
      return "GenreFacet";
    case "ComposerChip":
      return "ComposerFacet";
  }
}

export function hasChoice(shown: Facet, selection: Selection): boolean {
  return chosenLabel(shown, selection) !== undefined;
}

/** The words on a chip in its facet's row, where the facet's name stands beside it: "3" in the Grade row. */
export function label(chip: Chip): string {
  switch (chip.kind) {
    case "SourceChip":
      return chip.value === undefined ? "All" : sourceName(chip.value);
    case "GradeChip":
      if (chip.value >= PieceGrade.beyond) return "Beyond 8";
      if (chip.value <= 0) return "Initial";
      return String(chip.value);
    case "PeriodChip":
      return PeriodModule.label(chip.value);
    case "GenreChip":
      return GenreModule.label(chip.value);
    case "ComposerChip":
      return shortName(chip.value);
  }
}

export function facetName(shown: Facet): string {
  switch (shown) {
    case "SourceFacet":
      return "Pieces";
    case "GradeFacet":
      return "Grade";
    case "PeriodFacet":
      return "Period";
    case "GenreFacet":
      return "Genre";
    case "ComposerFacet":
      return "Composer";
  }
}

/** The words on a facet's button on phones: the choice, such as "Grade 4", or the facet's name when nothing is chosen. */
export function facetLabel(shown: Facet, selection: Selection): string {
  const chosen = chosenLabel(shown, selection);
  if (chosen !== undefined) return chosen;
  if (shown === "SourceFacet") return "All";
  return facetName(shown);
}

function chosenLabel(shown: Facet, selection: Selection): string | undefined {
  switch (shown) {
    case "SourceFacet":
      return selection.source === undefined
        ? undefined
        : sourceName(selection.source);
    case "GradeFacet":
      return selection.grade === undefined
        ? undefined
        : PieceGrade.label(selection.grade);
    case "PeriodFacet":
      return selection.period === undefined
        ? undefined
        : PeriodModule.label(selection.period);
    case "GenreFacet":
      return selection.genre === undefined
        ? undefined
        : GenreModule.label(selection.genre);
    case "ComposerFacet":
      return selection.composer === undefined
        ? undefined
        : shortName(selection.composer);
  }
}

/** The family name, or the whole name when it is not a person's: "Bach", "Traditional". */
export function shortName(composer: string): string {
  return Composer.listed(composer).split(",")[0] ?? composer;
}

/** The names for a row of composer chips: family names, or the listed names of composers who share a family name. */
export function composerLabels(composers: readonly string[]): string[] {
  const shortNames = composers.map(shortName);
  const isShared = (name: string) =>
    shortNames.filter((other) => other === name).length > 1;
  return composers.map((composer, index) => {
    const name = shortNames[index] as string;
    return isShared(name) ? Composer.listed(composer) : name;
  });
}

function sourceName(source: Source): string {
  switch (source) {
    case "Yours":
      return "Added by you";
    case "BuiltIn":
      return "Built in";
  }
}

/** How many pieces match and how many collections they belong to, such as "38 pieces in 9 collections". */
export function summary(counted: {
  pieces: number;
  collections: number;
}): string {
  if (counted.collections === 0) return pieces(counted.pieces);
  return `${pieces(counted.pieces)} in ${quantity(counted.collections, "collection", "collections")}`;
}

/** What a screen reader announces for a chip with a count: "Romantic, 306 pieces". */
export function accessibleName(name: string, count: number): string {
  return `${name}, ${pieces(count)}`;
}

/** The words on the button that closes a sheet: "Show 38 pieces". */
export function showLabel(count: number): string {
  return `Show ${pieces(count)}`;
}

function pieces(count: number): string {
  return quantity(count, "piece", "pieces");
}

function quantity(count: number, singular: string, plural: string): string {
  return `${thousands(count)} ${count === 1 ? singular : plural}`;
}

/** A whole number with commas between groups of three digits: "1,008". */
export function thousands(number: number): string {
  if (Math.abs(number) < 1000) return String(number);
  const lastGroup = String(Math.abs(remainderBy(1000, number))).padStart(
    3,
    "0",
  );
  return `${thousands(idiv(number, 1000))},${lastGroup}`;
}
