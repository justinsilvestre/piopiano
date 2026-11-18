/**
 * The cadences the experts give a piece, which the engine's cadences are compared with. An expert who labels cadences, as DCML's annotators do,
 * gives the cadences labelled; an expert who marks where phrases end gives a cadence at each mark where the chords make one;
 * for any other expert they are derived from the numerals (see `cadence-of-numerals.ts`).
 * A cadence is shared where the other expert's numerals give a cadence of the same family at the same place, labelled, derived, or by its chords alone.
 */
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { CadenceKind, LabelledCadence } from "./cadence-labels.ts";
import {
  type CadenceFamily,
  type DerivedCadence,
  derivedCadencesOf,
  familiesOf,
  familyOfKind,
  markedCadencesOf,
  type PhraseMark,
  type ScoreFacts,
} from "./cadence-of-numerals.ts";
import type { PlacedLabel } from "./place-labels.ts";

/** Whether the other expert gives the same family of cadence at the place, another family, none, or there is no other expert. */
export type CadenceAgreement =
  | "Both"
  | "OtherKind"
  | "OneExpert"
  | "OnlyExpert";

export type ReferenceCadence = DerivedCadence &
  Readonly<{
    expert: string;
    source: CadenceSource;
    agreement: CadenceAgreement;
    /** The families the other expert gives at the place, where they differ from this cadence's. */
    otherFamilies: readonly CadenceFamily[];
  }>;

/** For an expert who labels cadences, how far the cadences derived from the same expert's numerals meet the labelled ones. */
export type Derivation = Readonly<{
  expert: string;
  labelled: number;
  derived: number;
  /** The derived cadences at a labelled cadence of the same family. */
  derivedLabelled: number;
  /** The labelled cadences at a derived cadence of the same family. */
  labelledDerived: number;
}>;

/** Where an expert's cadences come from: the expert's cadence labels, the expert's marks of phrase ends, or the numerals alone. */
export type CadenceSource = "Labelled" | "Marked" | "Derived";

export type CadenceExpert = Readonly<{
  name: string;
  labels: readonly PlacedLabel[];
  labelled: readonly LabelledCadence[] | undefined;
  phraseMarks: readonly PhraseMark[] | undefined;
}>;

/**
 * An expert's own cadences, whether the expert says where phrases end (by labelling cadences or marking phrase ends),
 * and the families the expert's numerals give by their chords at any place.
 */
export type ExpertCadences = Readonly<{
  cadences: readonly DerivedCadence[];
  saysWherePhrasesEnd: boolean;
  familiesAt: (onset: number) => readonly CadenceFamily[];
}>;

export type ReferenceCadences = Readonly<{
  /** Every expert's cadences, each shared cadence once, under the first expert who gives it. */
  cadences: readonly ReferenceCadence[];
  /** Each expert's own cadences and the families their numerals give, for telling which of the engine's cadences no expert implies. */
  byExpert: readonly ExpertCadences[];
  derivations: readonly Derivation[];
}>;

export function referenceCadencesOf(
  experts: readonly CadenceExpert[],
  score: ScoreFacts,
): ReferenceCadences {
  const byExpert = experts.map((each) => expertCadencesOf(each, score));
  const cadences = experts.flatMap((expert, index) => {
    const own = byExpert[index] as ExpertCadences;
    const other = byExpert[index === 0 ? 1 : 0];
    return own.cadences.flatMap((cadence) => {
      const family = familyOfKind(cadence.kind);
      const others = other === undefined ? [] : othersAt(other, cadence, score);
      const isCountedBefore =
        index > 0 &&
        byExpert[0]?.cadences.some(
          (earlier) =>
            familyOfKind(earlier.kind) === family &&
            isNear(earlier.onset, cadence, score),
        );
      if (isCountedBefore) return [];
      return [
        {
          ...cadence,
          expert: expert.name,
          source: sourceOf(expert),
          agreement: agreementOf(other, others, family),
          otherFamilies: others.includes(family) ? [] : others,
        } satisfies ReferenceCadence,
      ];
    });
  });
  return {
    cadences,
    byExpert,
    derivations: experts.flatMap((each) => derivationOf(each, score)),
  };
}

function agreementOf(
  other: ExpertCadences | undefined,
  others: readonly CadenceFamily[],
  family: CadenceFamily,
): CadenceAgreement {
  if (other === undefined) return "OnlyExpert";
  if (others.includes(family)) return "Both";
  return others.length > 0 ? "OtherKind" : "OneExpert";
}

/**
 * The families the other expert gives at the cadence's place: of the expert's own cadences there, and, for an expert who does not say
 * where phrases end, of the expert's numerals. An expert who labels or marks no phrase end there hears no cadence there, whatever the chords.
 */
function othersAt(
  other: ExpertCadences,
  cadence: DerivedCadence,
  score: ScoreFacts,
): readonly CadenceFamily[] {
  const own = other.cadences
    .filter((each) => isNear(each.onset, cadence, score))
    .map((each) => familyOfKind(each.kind));
  const byChords = other.saysWherePhrasesEnd
    ? []
    : other.familiesAt(cadence.onset);
  return [...new Set([...own, ...byChords])];
}

function expertCadencesOf(
  expert: CadenceExpert,
  score: ScoreFacts,
): ExpertCadences {
  const familiesAt = (onset: number) => {
    const near = expert.labels.flatMap((label, index) =>
      Math.abs(label.onset - onset) <=
      score.beatLengthAt(label.measure) + TOLERANCE
        ? familiesOf(expert.labels[index - 1], label)
        : [],
    );
    return [...new Set(near)];
  };
  const source = sourceOf(expert);
  return {
    cadences:
      source === "Labelled"
        ? placedCadencesOf(expert, score)
        : source === "Marked"
          ? markedCadencesOf(expert.labels, expert.phraseMarks ?? [], score)
          : derivedCadencesOf(expert.labels, score),
    saysWherePhrasesEnd: source !== "Derived",
    familiesAt,
  };
}

function sourceOf(expert: CadenceExpert): CadenceSource {
  if (expert.labelled !== undefined) return "Labelled";
  return expert.phraseMarks === undefined ? "Derived" : "Marked";
}

/** The expert's labelled cadences placed in time, each in the key of the expert's label sounding where it arrives. */
function placedCadencesOf(
  expert: CadenceExpert,
  score: ScoreFacts,
): readonly DerivedCadence[] {
  return (expert.labelled ?? []).flatMap((each) => {
    const span = score.spans.get(each.measure);
    if (span === undefined) return [];
    const onset = span.start + each.offset;
    return [
      {
        onset,
        measure: each.measure,
        beat: each.offset / score.beatLengthAt(each.measure) + 1,
        key: keyAt(expert.labels, onset),
        kind: each.kind,
      },
    ];
  });
}

function keyAt(labels: readonly PlacedLabel[], onset: number): Key {
  const sounding =
    labels.filter((each) => each.onset <= onset + TOLERANCE).at(-1) ??
    labels[0];
  return sounding?.key ?? { tonic: { letter: "C", alter: 0 }, mode: "Major" };
}

function derivationOf(
  expert: CadenceExpert,
  score: ScoreFacts,
): readonly Derivation[] {
  if (expert.labelled === undefined) return [];
  const labelled = placedCadencesOf(expert, score);
  const derived = derivedCadencesOf(expert.labels, score);
  const isMet = (one: DerivedCadence, others: readonly DerivedCadence[]) =>
    others.some(
      (other) =>
        familyOfKind(other.kind) === familyOfKind(one.kind) &&
        isNear(other.onset, one, score),
    );
  return [
    {
      expert: expert.name,
      labelled: labelled.length,
      derived: derived.length,
      derivedLabelled: derived.filter((each) => isMet(each, labelled)).length,
      labelledDerived: labelled.filter((each) => isMet(each, derived)).length,
    },
  ];
}

/** Whether a time is within a beat of where the cadence arrives. */
export function isNear(
  onset: number,
  cadence: Pick<DerivedCadence, "onset" | "measure">,
  score: Pick<ScoreFacts, "beatLengthAt">,
): boolean {
  return (
    Math.abs(onset - cadence.onset) <=
    score.beatLengthAt(cadence.measure) + TOLERANCE
  );
}

const TOLERANCE = 1e-6;

export type { CadenceKind };
