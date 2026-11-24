/**
 * The units the analysis groups phrases into, named in plain words wherever the analysis page shows them:
 * phrases grouped up to a strong cadence, and the music that follows such a cadence (Caplin, Cadence, pp. 16 and 38).
 */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  caplin,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

type GroupWords = Readonly<{
  name: string;
  claim: (claim: string) => string;
  variants?: Pattern["variants"];
}>;

/** The words for each kind of unit, by the id of its pattern. */
const GROUP_WORDS: Readonly<Record<string, GroupWords>> = {
  "cadenced-group": {
    name: "Group closing with a cadence",
    claim: (claim) =>
      claim.includes("one of")
        ? "One or more phrases heard together, closed by one of the strong cadences heard at its goal."
        : "One or more phrases heard together, closed by a strong cadence at its goal.",
    variants: [
      {
        text: "Caplin calls the unit that a cadence closes a cadenced group, after Lerdahl and Jackendoff: a whole theme, or a part of one, such as the first or the second phrase of a period.",
        citation: caplin(16),
      },
    ],
  },
  "cadenced-group-begun": {
    name: "Group heading for a cadence",
    claim: () =>
      "A group of phrases begins here and has not reached a strong cadence yet.",
  },
  "closing-section": {
    name: "Closing section",
    claim: () =>
      "Music after the perfect authentic cadence that holds on to its tonic, up to a smaller cadence that closes only this section.",
  },
  "standing-on-the-dominant": {
    name: "Standing on the dominant",
    claim: () =>
      "Music after the half cadence that holds on to its dominant, up to a half cadence that restates it and closes only this section.",
  },
};

/**
 * The unit as the page shows it, with its plain name in its label and its pattern, and its sentence in plain words. Any other reading is given back as it is.
 * A group closed by a cadence is labelled with the kind of that cadence where one is given, as "Group closing with a half cadence" for "half cadence".
 * A group still heading for a cadence at the end of the music is labelled and described as ending with the music.
 */
export function groupNamed(
  hypothesis: Hypothesis,
  cadenceKind?: string,
  isAtEnd = false,
): Hypothesis {
  const { pattern } = hypothesis;
  const words = pattern && GROUP_WORDS[pattern.id];
  if (pattern === undefined || words === undefined) return hypothesis;
  const isEnded = isAtEnd && pattern.id === "cadenced-group-begun";
  const kept = namedKept.get(hypothesis) ?? new Map<string, Hypothesis>();
  namedKept.set(hypothesis, kept);
  const keptKey = `${cadenceKind ?? ""}${isEnded ? ":ended" : ""}`;
  const known = kept.get(keptKey);
  if (known !== undefined) return known;
  const named = {
    ...hypothesis,
    label: isEnded
      ? ENDED_GROUP_NAME
      : cadenceKind === undefined || pattern.id !== "cadenced-group"
        ? words.name
        : `Group closing with ${withArticle(cadenceKind)}`,
    claim: isEnded ? ENDED_GROUP_CLAIM : words.claim(hypothesis.claim),
    pattern: {
      ...pattern,
      name: isEnded ? ENDED_GROUP_NAME : words.name,
      ...(words.variants === undefined ? {} : { variants: words.variants }),
    },
  };
  kept.set(keptKey, named);
  return named;
}

const ENDED_GROUP_NAME = "Group ending with the music";
const ENDED_GROUP_CLAIM =
  "A group of phrases begins here and goes on to the end of the music. No strong cadence was heard to close it.";

/** Words that name a thing with "a" or "an" before them, as "an imperfect authentic cadence". */
function withArticle(words: string): string {
  return /^[aeiou]/i.test(words) ? `an ${words}` : `a ${words}`;
}

/** The units named so far, by the kind of cadence named, so that a bar is drawn again only when its reading changes. */
const namedKept = new WeakMap<Hypothesis, Map<string, Hypothesis>>();
