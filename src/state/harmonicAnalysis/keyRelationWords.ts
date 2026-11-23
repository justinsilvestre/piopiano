/** How the analysis screen says a key relates to the home key: beside the key's name, and in sentences for a closer look. */
import {
  isCloselyRelated,
  type KeyRelation,
  keyNumeralOf,
  relationOf,
} from "#state/harmonicAnalysis/keyRelation.ts";
import {
  type Key,
  keyName,
  signatureFifthsOf,
} from "#state/harmonicAnalysis/patterns/key.ts";

/**
 * The key's name with its relation to the home key, as "G major, the dominant key", or with the key it follows where the relation has no name and the two share a tonic,
 * as "C minor, the minor mode of C major", or else with its numeral, as "E♭ major (♭III)".
 */
export function keyNameBeside(key: Key, home: Key, before?: Key): string {
  const relation = relationOf(key, home);
  if (relation === "Parallel")
    return `${keyName(key)}, the ${modeWord(key)} mode of the home key`;
  const words = relationWords(relation, key);
  if (words !== undefined) return `${keyName(key)}, ${words}`;
  return before !== undefined && relationOf(key, before) === "Parallel"
    ? keyNameByMode(key, before)
    : `${keyName(key)} (${keyNumeralOf(key, home)})`;
}

/** The key's name as the mode of another key with the same tonic, as "C minor, the minor mode of C major". */
export function keyNameByMode(key: Key, other: Key): string {
  return `${keyName(key)}, the ${modeWord(key)} mode of ${keyName(other)}`;
}

function modeWord(key: Key): string {
  return key.mode === "Major" ? "major" : "minor";
}

/** What a closer look at the key says about how it relates to the home key, and whether the two are closely related. */
export function keyRelationSentences(key: Key, home: Key): readonly string[] {
  const [own, homeName] = [keyName(key), keyName(home)];
  const relation = relationOf(key, home);
  if (relation === "Home")
    return [`${own} is the home key, the key the music is first heard in.`];
  if (relation === "Respelled")
    return [
      `${own} is the home key, ${homeName}, spelled another way. Its tonic sounds the same, so the music has not changed key.`,
    ];
  const words = relationWords(relation, key);
  const numeral = `the key of ${keyNumeralOf(key, home)}`;
  const what = words === undefined ? numeral : `${words}, ${numeral}`;
  return [
    `In ${homeName}, the home key, ${own} is ${what}.`,
    relation === "Parallel"
      ? "The two keys share a tonic, so moving between them changes the mode rather than the key."
      : signatureSentence(key, home),
  ];
}

function relationWords(relation: KeyRelation, key: Key): string | undefined {
  const mode = modeWord(key);
  switch (relation) {
    case "Home":
      return "the home key";
    case "Respelled":
      return "the home key spelled another way";
    case "Parallel":
      return `the parallel ${mode}`;
    case "Relative":
      return `the relative ${mode}`;
    case "Dominant":
      return "the dominant key";
    case "Subdominant":
      return "the subdominant key";
    case "RelativeOfDominant":
      return `the relative ${mode} of the dominant`;
    case "RelativeOfSubdominant":
      return `the relative ${mode} of the subdominant`;
    case "DominantMajor":
      return "the dominant major";
    case "Unnamed":
      return undefined;
  }
}

function signatureSentence(key: Key, home: Key): string {
  const [own, homeName] = [keyName(key), keyName(home)];
  if (signatureFifthsOf(key) === signatureFifthsOf(home))
    return `${own} and ${homeName} share a key signature, so the two keys are closely related.`;
  const apart = isCloselyRelated(key, home)
    ? "only one apart, so the two keys are closely related"
    : "more than one apart, so the two keys are distantly related";
  return `${own} has ${signatureWords(key, false)} in its key signature and ${homeName} has ${signatureWords(home, true)}, ${apart}.`;
}

const COUNTS = ["", "one", "two", "three", "four", "five", "six", "seven"];

/** The sharps or flats of the key's signature in words, as "three flats", or "none" where the sentence has already said "in its key signature". */
function signatureWords(key: Key, isAfterSignature: boolean): string {
  const fifths = signatureFifthsOf(key);
  if (fifths === 0) return isAfterSignature ? "none" : "no sharps or flats";
  const count = Math.abs(fifths);
  const sign = fifths > 0 ? "sharp" : "flat";
  return `${COUNTS[count] ?? count} ${sign}${count === 1 ? "" : "s"}`;
}
