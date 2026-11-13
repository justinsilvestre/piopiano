import { indexes, words } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { toList } from "#core/dict.ts";
import { member } from "#core/list.ts";

/** How the composer is listed, family name first: "Bach, Johann Sebastian". */
export function listed(composer: string): string {
  const [family, given] = familyAndGiven(composer);
  if (given === "") return composer.trim();
  return `${family}, ${given}${note(composer)}`;
}

/** A key that sorts composers by family name, then given names, ignoring case and accents. */
export function sortKey(composer: string): string {
  const [family, given] = familyAndGiven(composer);
  return [...`${family} ${given}`.toLowerCase()].map(plainLetter).join("");
}

/** Every composer named in the given list, once, with the number of times they are named, sorted by family name. */
export function tally(
  composers: readonly string[],
): readonly (readonly [string, number])[] {
  const counts = new Map<string, number>();
  for (const composer of composers)
    if (composer.trim() !== "")
      counts.set(composer, (counts.get(composer) ?? 0) + 1);
  return sortBy(([composer]) => sortKey(composer), toList(counts));
}

function familyAndGiven(composer: string): readonly [string, string] {
  const name = withoutNote(composer);
  const parts = name.split(",");
  if (parts.length === 2)
    return [(parts[0] ?? "").trim(), (parts[1] ?? "").trim()];
  return isPersonName(name) ? splitLast(words(name)) : [name, ""];
}

function splitLast(wordList: readonly string[]): readonly [string, string] {
  const reversed = [...wordList].reverse();
  const [suffix, family] = reversed;
  const given = reversed.slice(2);
  if (suffix !== undefined && family !== undefined) {
    if (member(suffix, generationalSuffixes) && given.length > 0)
      return [`${family} ${suffix}`, [...given].reverse().join(" ")];
    return [suffix, [...reversed.slice(1)].reverse().join(" ")];
  }
  if (suffix !== undefined) return [suffix, ""];
  return ["", ""];
}

/** Endings that tell apart people of the same name, as in "Johann Strauss II". */
const generationalSuffixes = ["I", "II", "III", "IV", "Jr.", "Sr."];

function isPersonName(name: string): boolean {
  return (
    words(name).length > 1 &&
    !collectiveNames.some((word) => name.toLowerCase().startsWith(word))
  );
}

/** The beginnings of names that stand for no one person. */
const collectiveNames = [
  "traditional",
  "anonymous",
  "anon.",
  "unknown",
  "folk",
];

function withoutNote(composer: string): string {
  return (composer.split("(")[0] ?? "").trim();
}

function note(composer: string): string {
  const [start] = indexes("(", composer);
  return start === undefined ? "" : ` ${composer.slice(start).trim()}`;
}

function plainLetter(letter: string): string {
  return accented.get(letter) ?? letter;
}

const accented: ReadonlyMap<string, string> = new Map(
  (
    [
      ["àáâãäåā", "a"],
      ["çćč", "c"],
      ["ď", "d"],
      ["èéêëēěę", "e"],
      ["ìíîïī", "i"],
      ["łľ", "l"],
      ["ñńň", "n"],
      ["òóôõöøō", "o"],
      ["řŕ", "r"],
      ["śšş", "s"],
      ["ťţ", "t"],
      ["ùúûüůū", "u"],
      ["ýÿ", "y"],
      ["źžż", "z"],
    ] as const
  ).flatMap(([letters, plain]) =>
    [...letters].map((letter) => [letter, plain] as const),
  ),
);
