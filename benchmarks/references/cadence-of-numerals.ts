/**
 * Cadences read from an expert's Roman numerals, for experts who do not label cadences. These cadences are derived, not labelled.
 *
 * The chords follow Kostka, Payne, and Almén, Tonal Harmony (2023): an authentic cadence is a tonic triad after some form of V or vii°,
 * perfect when V and I are both in root position with the tonic in the melody over the I, and imperfect otherwise (pp. 145–147);
 * a half cadence ends on V, after any other chord (p. 147); a deceptive cadence is V followed by the submediant, vi or VI (pp. 88–89, 147);
 * a plagal cadence is IV followed by I (p. 148). A cadential six-four stands for the V it delays (p. 135).
 * An evaded cadence, V in root position followed by I⁶, follows Burstein and Straus, Concise Introduction to Tonal Harmony (2014), p. 176.
 *
 * Not every V–I is a cadence, only one that ends a phrase (KPA p. 147), so a derived cadence must also show three signs of ending one:
 * - its chords are in root position, as phrases almost always end with root-position V or V⁷ to root-position I, or with root-position V
 *   (Burstein and Straus, p. 112);
 * - its goal falls on a stronger beat than the chord before it, or both fall on downbeats (KPA p. 149), or its goal is the expert's last chord,
 *   since the final tonic triad is a piece's ultimate goal (KPA p. 145);
 * - it ends a passage of at least two measures since the expert's first label or the cadence before, since a cadence is the goal
 *   of a longer passage, usually at least a few measures (KPA p. 147).
 * An expert who marks where phrases end, as the TAVERN encoders do with "||", gives a cadence at each mark instead, by its chords alone.
 * Evaded cadences end no phrase, so none is derived.
 */
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import type { CadenceKind } from "./cadence-labels.ts";
import type { MeasureSpan, PlacedLabel } from "./place-labels.ts";
import type { ExpertLabel } from "./read-roman-text.ts";

/** A kind of cadence by its chords alone: authentic cadences, perfect or not, are one family. */
export type CadenceFamily =
  | "Authentic"
  | "Half"
  | "Deceptive"
  | "Evaded"
  | "Plagal";

export function familyOfKind(kind: CadenceKind): CadenceFamily {
  return FAMILY_OF_KIND[kind];
}

const FAMILY_OF_KIND: Readonly<Record<CadenceKind, CadenceFamily>> = {
  PAC: "Authentic",
  IAC: "Authentic",
  HC: "Half",
  DC: "Deceptive",
  EC: "Evaded",
  PC: "Plagal",
};

/** A cadence derived from an expert's numerals: where its goal arrives, in whole notes and as measure and beat, its key, and its kind. */
export type DerivedCadence = Readonly<{
  onset: number;
  measure: number;
  beat: number;
  key: Key;
  kind: CadenceKind;
}>;

/** What the derivation reads from the score: the beat's length in each measure, each measure's span, and whether the tonic is the highest note as a goal arrives. */
export type ScoreFacts = Readonly<{
  beatLengthAt: (measure: number) => number;
  spans: ReadonlyMap<number, MeasureSpan>;
  isTonicOnTop: (onset: number, key: Key) => boolean;
}>;

type Parts = Readonly<{
  roman: string;
  figure: string;
  isPlain: boolean;
}>;

const NUMERAL =
  /^([b#]?)(Cad|It|Fr|Ger|N|VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)([o+ø]?)([#b\d]*)/;
const SEVENTH_FIGURES = ["7", "65", "43", "42", "2"];
const ROOT_FIGURES = ["", "5", "53", "7", "9"];

function partsOf(numeral: string): Parts {
  const [base = "", ...applied] = numeral.replace(/\[[^\]]*\]/g, "").split("/");
  const [, accidental = "", roman = "", , figure = ""] =
    NUMERAL.exec(base) ?? [];
  return {
    roman,
    figure,
    isPlain: accidental === "" && applied.length === 0,
  };
}

const isNamed = (parts: Parts, ...romans: readonly string[]) =>
  parts.isPlain && romans.includes(parts.roman);
const isDominant = (parts: Parts) => isNamed(parts, "V", "vii", "Cad");
const isTonicTriad = (parts: Parts) =>
  isNamed(parts, "I", "i") &&
  !["64", ...SEVENTH_FIGURES].includes(parts.figure);
const isRoot = (parts: Parts) =>
  parts.roman === "Cad" || ROOT_FIGURES.includes(parts.figure);

/** The families of cadence that moving from the first label to the second makes by its chords, in the same key. */
export function familiesOf(
  approach: ExpertLabel | undefined,
  goal: ExpertLabel | undefined,
): readonly CadenceFamily[] {
  if (approach === undefined || goal === undefined) return [];
  if (keyId(approach.key) !== keyId(goal.key)) return [];
  const [from, to] = [partsOf(approach.numeral), partsOf(goal.numeral)];
  const families: CadenceFamily[] = [];
  if (isTonicTriad(to) && isDominant(from)) families.push("Authentic");
  if (isTonicTriad(to) && isNamed(from, "V") && isRoot(from) && !isRoot(to))
    families.push("Evaded");
  if (
    isNamed(to, "V") &&
    !SEVENTH_FIGURES.includes(to.figure) &&
    !isNamed(from, "V")
  )
    families.push("Half");
  if (isNamed(to, "vi", "VI") && isNamed(from, "V")) families.push("Deceptive");
  if (isTonicTriad(to) && isNamed(from, "IV", "iv")) families.push("Plagal");
  return families;
}

/** The cadences an expert's labels give, with the signs of a phrase's end described above, in order. */
export function derivedCadencesOf(
  labels: readonly PlacedLabel[],
  score: ScoreFacts,
): readonly DerivedCadence[] {
  const candidates = labels.flatMap((goal, index) => {
    const approach = labels[index - 1];
    const family = familiesOf(approach, goal).find((each) => each !== "Evaded");
    return approach !== undefined &&
      family !== undefined &&
      isRootPositionEnding(approach, goal, family) &&
      (isOnStrongerBeat(approach, goal, score) || isLastChord(labels, index))
      ? [{ approach, goal, family }]
      : [];
  });
  // A V that goes on to the goal of a cadence of its own is that cadence's approach, not the goal of a half cadence.
  const goals = candidates.filter(
    (each) =>
      each.family !== "Half" ||
      !candidates.some((other) => other.approach === each.goal),
  );
  const found: DerivedCadence[] = [];
  let passageStart = labels[0]?.measure ?? 0;
  for (const { approach, goal, family } of goals) {
    if (goal.measure - passageStart < 2) continue;
    found.push({
      onset: goal.onset,
      measure: goal.measure,
      beat: goal.beat,
      key: goal.key,
      kind: kindOf(family, approach, goal, score),
    });
    passageStart = goal.measure;
  }
  return found;
}

/** Whether the label begins the analysis's last chord: every label after it names the same numeral in the same key. */
function isLastChord(labels: readonly PlacedLabel[], index: number): boolean {
  const goal = labels[index];
  return (
    goal !== undefined &&
    labels
      .slice(index + 1)
      .every(
        (each) =>
          each.numeral === goal.numeral && keyId(each.key) === keyId(goal.key),
      )
  );
}

/**
 * The cadences at the places where the expert marks a phrase's end, each a cadence where the chords up to the mark make one.
 * A phrase marked as ending on any V, with a seventh or applied to another degree, counts as ending with a half cadence,
 * since a half cadence ends with a V chord (KPA p. 147).
 */
export function markedCadencesOf(
  labels: readonly PlacedLabel[],
  marks: readonly PhraseMark[],
  score: ScoreFacts,
): readonly DerivedCadence[] {
  return labels.flatMap((goal, index) => {
    const approach = labels[index - 1];
    const isMarked = marks.some(
      (mark) =>
        mark.measure === goal.measure && Math.abs(mark.beat - goal.beat) < 0.05,
    );
    const endsOnV =
      partsOf(goal.numeral).roman === "V" &&
      approach !== undefined &&
      approach.numeral !== goal.numeral;
    const family =
      familiesOf(approach, goal).find((each) => each !== "Evaded") ??
      (endsOnV ? "Half" : undefined);
    if (!isMarked || approach === undefined || family === undefined) return [];
    return [
      {
        onset: goal.onset,
        measure: goal.measure,
        beat: goal.beat,
        key: goal.key,
        kind: kindOf(family, approach, goal, score),
      },
    ];
  });
}

/** Where an expert marks a phrase's end: the measure and beat of the label the mark follows. */
export type PhraseMark = Readonly<{ measure: number; beat: number }>;

function isRootPositionEnding(
  approach: PlacedLabel,
  goal: PlacedLabel,
  family: CadenceFamily,
): boolean {
  const [from, to] = [partsOf(approach.numeral), partsOf(goal.numeral)];
  return isRoot(to) && (family === "Half" || isRoot(from));
}

function isOnStrongerBeat(
  approach: PlacedLabel,
  goal: PlacedLabel,
  score: ScoreFacts,
): boolean {
  const [before, after] = [
    metricWeightOf(approach, score),
    metricWeightOf(goal, score),
  ];
  return after > before || (after === DOWNBEAT && before === DOWNBEAT);
}

const DOWNBEAT = 3;

/**
 * How strong the beat a label begins on is: 3 on the downbeat, 2 at the middle of a measure of four beats (or of any even number above two),
 * 1 on any other beat, and 0 off the beat.
 */
function metricWeightOf(label: PlacedLabel, score: ScoreFacts): number {
  const span = score.spans.get(label.measure);
  const beat = score.beatLengthAt(label.measure);
  if (span === undefined) return 0;
  const position = label.onset - span.start;
  const beats = Math.round(span.length / beat);
  if (Math.abs(position) < TOLERANCE) return DOWNBEAT;
  if (beats >= 4 && beats % 2 === 0 && isNear(position, span.length / 2))
    return 2;
  return isNear(position / beat, Math.round(position / beat)) ? 1 : 0;
}

const TOLERANCE = 1e-6;
const isNear = (one: number, other: number) =>
  Math.abs(one - other) < TOLERANCE;

function kindOf(
  family: CadenceFamily,
  approach: PlacedLabel,
  goal: PlacedLabel,
  score: ScoreFacts,
): CadenceKind {
  if (family === "Half") return "HC";
  if (family === "Deceptive") return "DC";
  if (family === "Plagal") return "PC";
  const isPerfect =
    isNamed(partsOf(approach.numeral), "V", "Cad") &&
    score.isTonicOnTop(goal.onset, goal.key);
  return isPerfect ? "PAC" : "IAC";
}
