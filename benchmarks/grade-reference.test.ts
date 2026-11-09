import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A built-in piece with a published grade. `grade` is the published grade on the app's scale: an ABRSM syllabus grade
 * as it is, Henle's level h as round(1.4 h − 0.4), and Piano Street's level as it is. `leftOut` gives the reason a piece
 * is not compared.
 */
type Reference = {
  pieceId: string;
  grade: number | "beyond" | null;
  leftOut?: string;
};

/** The grade that stands for "beyond Grade 8". */
const BEYOND = 9;

const root = path.resolve(import.meta.dirname, "..");
const references: Reference[] = readJson("benchmarks/grade-reference.json");
const shipped: { grades: Record<string, unknown> } = readJson(
  "public/built-in/piece-grades.json",
);

/** How far each compared piece's shipped grade is from its published one. */
const differences = references
  .filter((reference) => !reference.leftOut)
  .map((reference) =>
    Math.abs(
      shippedGrade(shipped.grades[reference.pieceId]) -
        publishedGrade(reference.grade),
    ),
  );

describe("The shipped grades of the reference pieces", () => {
  it("are within one grade of the published grade for most pieces", () => {
    expect(
      differences.filter((difference) => difference <= 1).length,
    ).toBeGreaterThan(differences.length / 2);
  });

  it("are never more than two grades from the published grade", () => {
    expect(Math.max(...differences)).toBeLessThanOrEqual(2);
  });
});

/** A shipped grade is a number, or a list starting with the number when the piece has a harder passage. */
function shippedGrade(entry: unknown): number {
  const grade = Array.isArray(entry) ? entry[0] : entry;
  return typeof grade === "number" ? grade : Number.NaN;
}

function publishedGrade(grade: Reference["grade"]): number {
  return grade === "beyond" ? BEYOND : (grade ?? Number.NaN);
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
}
