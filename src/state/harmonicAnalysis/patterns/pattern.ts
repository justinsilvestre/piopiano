/**
 * The shape of the pattern catalog: anything the analysis can name, with its definition and its source,
 * and the evidence that finding it in an interpretation contributes.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type { Rule } from "#state/harmonicAnalysis/rule.ts";

/** A page of a textbook that defines a pattern. Pages are the printed page numbers. */
export type Citation = Readonly<{ source: Source; page: number }>;

export type Source = "Kostka, Payne & Almén, Tonal Harmony (2023)";

export const kostka = (page: number): Citation => ({
  source: "Kostka, Payne & Almén, Tonal Harmony (2023)",
  page,
});

/**
 * Something the analysis can name. Its definition is restated from its source, never quoted.
 * Statements a source qualifies with "usually" or "most often" are tendencies, not part of the definition.
 */
export type Pattern = Readonly<{
  id: string;
  name: string;
  layer: Layer;
  definition: string;
  citation: Citation;
  /** The ids of the patterns this one takes for granted, such as the harmony a passing tone decorates. */
  presupposes: readonly string[];
}>;

/**
 * One piece of evidence an interpretation earns or loses. `key` is unique within an interpretation and the same for the same
 * finding in any interpretation, so two interpretations can be compared finding by finding.
 */
export type Contribution = Readonly<{
  key: string;
  patternId: string;
  rule: Rule;
  /** How much the finding adds to the interpretation's score, or takes away when negative. */
  amount: number;
  /** What was found, as a sentence for the screen. */
  description: string;
  /** What a partial match still needs from music not yet heard. Present only while the match is open. */
  expects?: string;
}>;

/**
 * Where detectors put what they find. Scoring many candidates only needs the total,
 * so a description is only written out when a sink asks for it.
 */
export type Sink = Readonly<{
  add: (
    finding: Readonly<{
      key: string;
      pattern: Pattern;
      rule: Rule;
      amount: number;
      expects?: string;
    }>,
    word: () => string,
  ) => void;
}>;
