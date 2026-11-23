/**
 * Keys named by how they relate to the home key (see `harmonicAnalysisHomeKey.ts`), wherever the analysis page shows them, forms of phrases named as the textbook names them, groups of phrases named in plain words,
 * and readings of a Roman numeral's chord named with the numeral's key.
 */
import {
  type Analysis,
  type Hypothesis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { keyOfName } from "#state/harmonicAnalysis/keyRelation.ts";
import {
  keyNameBeside,
  keyRelationSentences,
} from "#state/harmonicAnalysis/keyRelationWords.ts";
import {
  type Key,
  keyId,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";
import { tonicization } from "#state/harmonicAnalysis/patterns/numeral.ts";
import { READINGS_BESIDE_A_NUMERAL } from "#state/page/harmonicAnalysisBarsShown.ts";
import { closingCadenceKindOf } from "#state/page/harmonicAnalysisClosedGroups.ts";
import { groupNamed } from "#state/page/harmonicAnalysisGroupNames.ts";
import {
  endsOnItsHarmony,
  isHeldHarmony,
} from "#state/page/harmonicAnalysisHeldHarmony.ts";
import { heldHarmonyNamed } from "#state/page/harmonicAnalysisHeldHarmonyNames.ts";
import { phraseFormNamed } from "#state/page/harmonicAnalysisPhraseNames.ts";
import { tonicizationNamed } from "#state/page/harmonicAnalysisTonicizations.ts";

/**
 * The reading as the page shows it: a key named as `keyReadingNamed` names it, a tonicization as `tonicizationNamed` names it, a form of phrase as `phraseFormNamed` names it,
 * a group of phrases as `groupNamed` names it, for the cadence that closes it after the event where one is given, a held harmony as `heldHarmonyNamed` names it, and a reading of a Roman numeral's chord as an embellishing chord, such as a cadential six-four, with the numeral's key before it,
 * as in "Am: Cad⁶₄", keeping its own label for a narrow bar.
 */
export function readingNamed(
  analysis: Analysis,
  hypothesis: Hypothesis,
  home: Key | undefined,
  eventIndex?: number,
): Hypothesis {
  if (hypothesis.layer === "Phrase") return phraseFormNamed(hypothesis);
  if (hypothesis.layer === "Group")
    return groupNamed(
      hypothesis,
      eventIndex === undefined
        ? undefined
        : closingCadenceKindOf(analysis, eventIndex, hypothesis),
    );
  if (hypothesis.layer === "Key" && hypothesis.pattern?.id === tonicization.id)
    return tonicizationNamed(analysis, hypothesis);
  if (isHeldHarmony(hypothesis))
    return heldHarmonyNamed(
      hypothesis,
      (id) => hypothesisOf(analysis, id),
      endsOnItsHarmony(analysis, hypothesis),
    );
  if (!READINGS_BESIDE_A_NUMERAL.includes(hypothesis.pattern?.id ?? ""))
    return keyReadingNamed(hypothesis, home);
  const known = keyedKept.get(hypothesis);
  if (known !== undefined) return known;
  const key = numeralKeyOf(analysis, hypothesis);
  const keyed =
    key === undefined
      ? hypothesis
      : {
          ...hypothesis,
          label: `${keyId(key)}: ${hypothesis.label}`,
          shortLabel: hypothesis.label,
        };
  keyedKept.set(hypothesis, keyed);
  return keyed;
}

/** The readings given their numeral's key so far, so that a bar is drawn again only when its reading changes. */
const keyedKept = new WeakMap<Hypothesis, Hypothesis>();

/** The key of the first Roman numeral a reading rests on. */
function numeralKeyOf(
  analysis: Analysis,
  hypothesis: Hypothesis,
): Key | undefined {
  const groundsOf = (each: Hypothesis) =>
    (each.dependsOn ?? []).flatMap((id) => hypothesisOf(analysis, id) ?? []);
  const numeral = groundsOf(hypothesis).find(
    (ground) => ground.layer === "Function",
  );
  const key =
    numeral && groundsOf(numeral).find((ground) => ground.layer === "Key");
  return key && keyOfName(key.label);
}

/**
 * The reading as the page shows it: a key named by how it relates to the home key, with its own name for a narrow bar,
 * and its sentence saying the same where the sentence only names the key. Any other reading, or a key where no home key is heard, is given back as it is.
 */
export function keyReadingNamed(
  hypothesis: Hypothesis,
  home: Key | undefined,
): Hypothesis {
  const key =
    hypothesis.layer === "Key" ? keyOfName(hypothesis.label) : undefined;
  if (key === undefined || home === undefined) return hypothesis;
  const byHome = namedKept.get(hypothesis) ?? new Map<string, Hypothesis>();
  namedKept.set(hypothesis, byHome);
  const homeName = keyName(home);
  const known = byHome.get(homeName);
  if (known !== undefined) return known;
  const named = namedFor(hypothesis, keyNameBeside(key, home));
  byHome.set(homeName, named);
  return named;
}

/** The readings named so far, by reading and then by the name of the home key, so that a bar is drawn again only when its name changes. */
const namedKept = new WeakMap<Hypothesis, Map<string, Hypothesis>>();

function namedFor(hypothesis: Hypothesis, label: string): Hypothesis {
  const { claim } = hypothesis;
  const isPlain = claim === `The music is in ${hypothesis.label}.`;
  return {
    ...hypothesis,
    label,
    shortLabel: hypothesis.label,
    claim: isPlain ? `The music is in ${label}.` : claim,
  };
}

/** What a closer look at a key says about how it relates to the home key, or nothing for another reading or where no home key is heard. */
export function keyRelationOf(
  hypothesis: Hypothesis,
  home: Key | undefined,
): readonly string[] {
  const key =
    hypothesis.layer === "Key" ? keyOfName(hypothesis.label) : undefined;
  return key === undefined || home === undefined
    ? []
    : keyRelationSentences(key, home);
}
