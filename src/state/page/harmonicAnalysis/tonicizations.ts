/**
 * How the page reads and names a tonicization: for a moment one of the key's triads is treated as a tonic, by way of its applied chord,
 * while the key's own tonic stays the tonic (Kostka, Payne & Almén, p. 256). It is named for the chord it tonicizes, as "tonicization of V (G major)".
 */
import {
  type Analysis,
  type Hypothesis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { transposed } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { keyOfName } from "#state/harmonicAnalysis/keyRelation.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import { tonicization } from "#state/harmonicAnalysis/patterns/numeral.ts";
import { kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export type Tonicization = Readonly<{
  /** The key the tonicization is heard in. */
  key: Key;
  /** The scale degree of the triad it tonicizes, from 1 for the tonic. */
  degree: number;
  /** The Roman numeral of that triad, such as "V" or "vi". */
  numeral: string;
  /** The Roman numeral of the applied chord that tonicizes it, such as "vii°⁶/V". */
  applied: string;
}>;

/** The tonicization a reading of the key row is, read from its applied chord, or nothing for another reading. */
export function tonicizationOf(
  analysis: Analysis,
  hypothesis: Hypothesis,
): Tonicization | undefined {
  if (hypothesis.pattern?.id !== tonicization.id) return undefined;
  const applied = groundsOf(analysis, hypothesis).find(
    (ground) =>
      ground.layer === "Function" && (ground.shortLabel ?? "").includes("/"),
  );
  const keyGround =
    applied &&
    groundsOf(analysis, applied).find((each) => each.layer === "Key");
  const key = keyGround && keyOfName(keyGround.label);
  const text = applied?.shortLabel ?? "";
  const numeral = text.slice(text.indexOf("/") + 1);
  const degree = NUMERALS.indexOf(numeral.toUpperCase()) + 1;
  return key === undefined || degree === 0
    ? undefined
    : { key, degree, numeral, applied: text };
}

function groundsOf(analysis: Analysis, hypothesis: Hypothesis) {
  return (hypothesis.dependsOn ?? []).flatMap(
    (id) => hypothesisOf(analysis, id) ?? [],
  );
}

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
/** The semitones from the tonic to each degree of the major scale and of the natural minor scale, on which Kostka, Payne & Almén build the numerals of a minor key's tonicized triads (p. 257). */
const STEPS: Readonly<Record<Key["mode"], readonly number[]>> = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
};

/** The key whose tonic is the triad of the given Roman numeral in the given key: major for a capital numeral, minor for a small one. */
export function keyTonicized(key: Key, numeral: string): Key {
  const degree = NUMERALS.indexOf(numeral.toUpperCase());
  return {
    tonic: transposed(key.tonic, degree, STEPS[key.mode][degree] ?? 0),
    mode: numeral === numeral.toUpperCase() ? "Major" : "Minor",
  };
}

/** The words on a tonicization's tab, from the widest form down, or none where it cannot be read. */
export function tonicizationLabelForms(
  found: Tonicization | undefined,
): readonly string[] {
  if (found === undefined) return [];
  const tonicized = keyName(keyTonicized(found.key, found.numeral));
  return [
    `tonicization of ${found.numeral} (${tonicized})`,
    `tonicization of ${found.numeral}`,
    found.numeral,
  ];
}

/**
 * A tonicization as the page shows it: named for the chord it tonicizes, with a sentence saying that the music stays in its key,
 * and Kostka, Payne & Almén's account beside its definition. Any other reading is given back as it is.
 */
export function tonicizationNamed(
  analysis: Analysis,
  hypothesis: Hypothesis,
): Hypothesis {
  const known = namedKept.get(hypothesis);
  if (known !== undefined) return known;
  const found = tonicizationOf(analysis, hypothesis);
  if (found === undefined || hypothesis.pattern === undefined)
    return hypothesis;
  const [label = hypothesis.label, shortLabel] = tonicizationLabelForms(found);
  const tonicized = keyName(keyTonicized(found.key, found.numeral));
  const named = {
    ...hypothesis,
    label,
    ...(shortLabel === undefined ? {} : { shortLabel }),
    claim: `Still in ${keyName(found.key)}. A tonicization of ${found.numeral}: for a moment the music treats ${tonicized}, its ${found.numeral}, as a tonic, by way of ${found.applied}, without leaving the key.`,
    pattern: {
      ...hypothesis.pattern,
      variants: [...(hypothesis.pattern.variants ?? []), KOSTKA_ACCOUNT],
    },
  };
  namedKept.set(hypothesis, named);
  return named;
}

/** The readings named so far, so that a bar is drawn again only when its reading changes. */
const namedKept = new WeakMap<Hypothesis, Hypothesis>();

const KOSTKA_ACCOUNT = {
  text: "Kostka, Payne & Almén say that the applied chord tonicizes the chord it leads to: it gives that chord special weight, but the tonic of the passage does not change.",
  citation: kostka(256),
};
