/**
 * The shape of the pattern catalog: anything the analysis can name, with its definition and its source.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";

/** A page of a textbook. Pages are the printed page numbers. */
export type Citation = Readonly<{ source: Source; page: number }>;

export type Source =
  | "Burstein & Straus, Concise Introduction to Tonal Harmony (2014)"
  | "Kostka, Payne & Almén, Tonal Harmony (2023)"
  | "Caplin, Cadence: A Study of Closure in Tonal Music (2024)";

export const burstein = (page: number): Citation => ({
  source: "Burstein & Straus, Concise Introduction to Tonal Harmony (2014)",
  page,
});

export const kostka = (page: number): Citation => ({
  source: "Kostka, Payne & Almén, Tonal Harmony (2023)",
  page,
});

export const caplin = (page: number): Citation => ({
  source: "Caplin, Cadence: A Study of Closure in Tonal Music (2024)",
  page,
});

/** A definition restated from one source. */
export type Definition = Readonly<{ text: string; citation: Citation }>;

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
  /** Definitions from other sources that differ from the main one, kept side by side rather than reconciled. */
  variants?: readonly Definition[];
  /** The ids of the patterns this one takes for granted, such as the harmony a passing tone decorates. */
  presupposes: readonly string[];
}>;
