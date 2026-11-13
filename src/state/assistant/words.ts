/** Compares titles and names word by word, ignoring case, accents, and punctuation. */

const nonWord = /[^a-z0-9]+/;

const unaccentedFrom = [..."àáâãäåçèéêëìíîïñòóôõöøùúûüýÿ"];
const unaccentedTo = [..."aaaaaaceeeeiiiinoooooouuuuyy"];

const unaccented: ReadonlyMap<string, string> = new Map(
  unaccentedFrom.map((char, index) => [char, unaccentedTo[index] as string]),
);

/** The words of a text in lower case without accents, so that "Frédéric" and "frederic" are the same word. */
export function words(text: string): string[] {
  return [...text.toLowerCase()]
    .map((char) => unaccented.get(char) ?? char)
    .join("")
    .split(nonWord)
    .filter((word) => word !== "");
}

/**
 * Whether `fuller` names the same thing as `short`, with more of it written out: "Frédéric
 * Chopin" for "Chopin", "J. S. Bach" written as "Johann Sebastian Bach", or a title with its key added.
 * Every word of the short form must appear in the fuller one in the same order, and a single letter
 * counts as the initial of a word.
 */
export function isFullerForm(short: string, fuller: string): boolean {
  return (
    short !== fuller &&
    words(short).length > 0 &&
    appearInOrder(words(short), words(fuller))
  );
}

function appearInOrder(
  needed: readonly string[],
  available: readonly string[],
): boolean {
  let position = 0;
  for (const word of needed) {
    for (;;) {
      const candidate = available[position];
      if (candidate === undefined) return false;
      position++;
      if (
        word === candidate ||
        (word.length === 1 && candidate.startsWith(word))
      )
        break;
    }
  }
  return true;
}

/**
 * The catalogue numbers in a title, written the same way whatever their spelling, so that
 * "Op.28 No. 20" gives `[ "op 28", "no 20" ]`.
 */
export function catalogueNumbers(title: string): string[] {
  const found: string[] = [];
  for (const match of title.toLowerCase().matchAll(catalogueNumber)) {
    const [, marker, number] = match;
    if (marker !== undefined && number !== undefined)
      found.push(`${normalMarker(marker)} ${number}`);
  }
  return found;
}

const catalogueNumber =
  /\b(opus|op|bwv|hwv|kv|k|hob|rv|woo|sz|twv|no|nr)\.?\s*(\d+[a-z]?)\b/g;

function normalMarker(marker: string): string {
  switch (marker) {
    case "opus":
      return "op";
    case "nr":
      return "no";
    case "kv":
      return "k";
    default:
      return marker;
  }
}

/**
 * Whether a title only names a form that many composers wrote in, such as "Prelude in E minor" or
 * "Impromptu in A-flat, Op. 12", so that it gives no basis for knowing the composer. A catalogue
 * belonging to one composer, such as BWV for Bach, makes a title specific.
 */
export function isGenericTitle(title: string): boolean {
  const remaining = words(title).filter(
    (word) => !(neutralWords.includes(word) || /^[0-9]*$/.test(word)),
  );
  return (
    !composerCatalogue.test(title.toLowerCase()) &&
    remaining.some((word) => formWords.includes(word)) &&
    remaining.every((word) => formWords.includes(word))
  );
}

const composerCatalogue = /\b(bwv|hwv|kv|k|hob|d|rv|woo|sz|twv|l|s)\.?\s*\d/;

/** Words that say nothing about who wrote a piece: keys, numbering, and joining words. */
const neutralWords: readonly string[] = [
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "flat",
  "sharp",
  "major",
  "minor",
  "dur",
  "moll",
  "in",
  "and",
  "for",
  "piano",
  "no",
  "nr",
  "op",
  "opus",
  "number",
  "the",
  "of",
  "en",
  "de",
  "i",
  "ii",
  "iii",
  "iv",
  "v",
  "vi",
];

const formWords: readonly string[] = [
  "prelude",
  "praeludium",
  "preludio",
  "fugue",
  "fuga",
  "sonata",
  "sonate",
  "sonatina",
  "sonatine",
  "impromptu",
  "etude",
  "study",
  "studie",
  "waltz",
  "valse",
  "walzer",
  "vals",
  "nocturne",
  "notturno",
  "mazurka",
  "polonaise",
  "minuet",
  "menuet",
  "minuetto",
  "invention",
  "inventio",
  "sinfonia",
  "ballade",
  "ballad",
  "scherzo",
  "rondo",
  "march",
  "marche",
  "marsch",
  "toccata",
  "fantasia",
  "fantasy",
  "fantaisie",
  "variations",
  "variation",
  "theme",
  "gavotte",
  "bourree",
  "sarabande",
  "allemande",
  "courante",
  "gigue",
  "aria",
  "air",
  "song",
  "lied",
  "piece",
  "pieces",
  "intermezzo",
  "rhapsody",
  "rhapsodie",
  "berceuse",
  "barcarolle",
  "barcarole",
  "lullaby",
  "partita",
  "suite",
  "allegro",
  "andante",
  "adagio",
  "largo",
  "presto",
  "moderato",
  "allegretto",
  "exercise",
  "chorale",
  "choral",
  "canon",
  "romance",
  "romanze",
  "serenade",
  "elegy",
  "elegie",
  "caprice",
  "capriccio",
  "humoresque",
  "bagatelle",
  "divertimento",
  "dance",
  "tango",
];
