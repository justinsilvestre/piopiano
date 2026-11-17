/** Reads passages prepared by `scripts/harmonic-analysis-passage.ts` from the development server. Only development loads this module (see `webEffects.ts`). */

const PASSAGES_PATH = "/.cache/analysis-passages/";

/** Reads the prepared passage with the given name, as written. */
export async function loadAnalysisPassage(name: string): Promise<unknown> {
  const response = await fetch(
    `${PASSAGES_PATH}${encodeURIComponent(name)}.json`,
  );
  if (!response.ok)
    throw new Error(
      `No passage named "${name}" has been prepared (${response.status}).`,
    );
  return response.json();
}
