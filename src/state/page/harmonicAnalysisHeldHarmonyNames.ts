/** Held harmonies named as the page shows them: on the numerals row, by the numeral of the harmony held, as held throughout the chords they take in. */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  harmonyOf,
  isHeldHarmony,
} from "#state/page/harmonicAnalysisHeldHarmony.ts";

/**
 * The reading as the page shows it, for a held harmony: a reading of the numerals row named as "C: I throughout", with the numeral alone for a narrow bar,
 * saying which harmony the chords are and what that harmony is in its key. Any other reading is given back as it is.
 */
export function heldHarmonyNamed(
  hypothesis: Hypothesis,
  hypothesisOf: (id: string) => Hypothesis | undefined,
): Hypothesis {
  if (!isHeldHarmony(hypothesis)) return hypothesis;
  const known = namedKept.get(hypothesis);
  if (known !== undefined) return known;
  const grounds = (hypothesis.dependsOn ?? []).flatMap(
    (id) => hypothesisOf(id) ?? [],
  );
  const chord = grounds.find((ground) => ground.layer === "Harmony");
  const numeral = grounds.find((ground) => ground.layer === "Function");
  const label = hypothesis.label.replace(HELD_AT_END, " throughout");
  const role = numeral && FUNCTION_AT_END.exec(numeral.claim)?.[1];
  const harmony = [chord && harmonyOf(chord.label), role].filter(Boolean);
  const named: Hypothesis = {
    ...hypothesis,
    layer: "Function",
    label,
    shortLabel: label.replace(KEY_AT_START, "").replace(HELD_AT_END_NEW, ""),
    claim: `These chords are one harmony${harmony.map((each) => `, ${each}`).join("")}. The chords between decorate it.`,
  };
  namedKept.set(hypothesis, named);
  return named;
}

/** The held harmonies named so far, so that a bar is drawn again only when its reading changes. */
const namedKept = new WeakMap<Hypothesis, Hypothesis>();

const HELD_AT_END = / held$/;
const HELD_AT_END_NEW = / throughout$/;
const KEY_AT_START = /^[A-G][♯♭𝄪𝄫]*m?: /u;
/** What a numeral's chord is in its key, at the end of the numeral's sentence, as "the tonic" in "…is I, the tonic." */
const FUNCTION_AT_END = /, (the [^,.]+)\.$/;
