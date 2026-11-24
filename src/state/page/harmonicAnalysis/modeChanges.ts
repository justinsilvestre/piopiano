/**
 * Where the analysis screen says that the music changes only its mode: between a major key and a minor key with the same tonic.
 * Kostka, Payne & Almén call such a move a change of mode and not a modulation, since the tonic stays (Tonal Harmony, 2023, pp. 300, 312, 362),
 * and Burstein & Straus say the same (Concise Introduction to Tonal Harmony, 2014, pp. 391, 400; pp. 261, 267 of the second edition).
 */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { keyOfName, relationOf } from "#state/harmonicAnalysis/keyRelation.ts";
import { keyNameByMode } from "#state/harmonicAnalysis/keyRelationWords.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  burstein,
  type Citation,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

/** What the textbooks say a change of mode is, for the closer look at one. */
export const changeOfMode: Pattern = {
  id: "change-of-mode",
  name: "Change of mode",
  layer: "Key",
  definition:
    "A move between a major key and a minor key with the same tonic, such as C major and C minor. The tonic stays the same, so the music changes its mode rather than its key, and the move is not called a modulation.",
  citation: kostka(300),
  variants: [
    {
      text: "The same holds wherever music moves between two parallel keys.",
      citation: kostka(312),
    },
    {
      text: "A whole passage in the parallel minor does not modulate either, since its tonic stays the center of the music.",
      citation: kostka(362),
    },
    {
      text: "A shift to the parallel minor is not a modulation, because a modulation changes the tonic.",
      citation: burstein(391),
    },
    {
      text: "The shift may take in a single chord or a whole section.",
      citation: burstein(400),
    },
  ],
  presupposes: ["key-major", "key-minor"],
};

/** The pages that say what a change of mode is, by textbook, for a closer look that explains one in a sentence of its own. */
export const changeOfModeSources = sourcesOf([
  changeOfMode.citation,
  ...(changeOfMode.variants ?? []).map((variant) => variant.citation),
]);

function sourcesOf(citations: readonly Citation[]): string {
  const sources = [...new Set(citations.map((each) => each.source))];
  return sources
    .map((source) => {
      const pages = citations.flatMap((each) =>
        each.source === source ? [each.page] : [],
      );
      return `${source}, ${pages.length === 1 ? "p." : "pp."} ${pages.join(", ")}`;
    })
    .join("; ");
}

/** The key's name as the mode of the other key where the two share a tonic, as "C minor, the minor mode of C major", or the name as it is. */
export function keyNamedAgainst(name: string, other: string): string {
  const [key, against] = [keyOfName(name), keyOfName(other)];
  return key !== undefined &&
    against !== undefined &&
    relationOf(key, against) === "Parallel"
    ? keyNameByMode(key, against)
    : name;
}

/**
 * A change of key between two keys with the same tonic, or a way of making one, named as the change of mode it is, with what the textbooks say of it.
 * Any other reading gives nothing.
 */
export function changeOfModeNamed(
  hypothesis: Hypothesis,
): Hypothesis | undefined {
  const [, fromName = "", toName = "", technique] =
    CHANGE.exec(hypothesis.label) ?? [];
  const [from, to] = [keyOfName(fromName), keyOfName(toName)];
  if (from === undefined || to === undefined) return undefined;
  if (relationOf(to, from) !== "Parallel") return undefined;
  const change = `${fromName} → ${toName}`;
  // The narrow form keeps the tonic once, as "C minor → major", so that a narrow bar still shows that only the mode changes.
  const shortLabel = `${fromName} → ${toName.replace(/^.* /, "")}`;
  if (technique !== undefined)
    return {
      ...hypothesis,
      label: `${change}, ${TECHNIQUE_WORDS[technique]}`,
      shortLabel,
      claim: `${hypothesis.claim.replace(/\.$/, "")}, changing only the mode.`,
      pattern: changeOfMode,
    };
  return {
    ...hypothesis,
    label: `${change}, a change of mode`,
    shortLabel,
    claim: `The music turns from ${fromName} to ${toName}. Both keys have the same tonic, the note ${tonicNameOf(to)}, so only the mode changes, ${modesOf(from, to)}. ${NOT_A_CHANGE_OF_KEY}`,
    pattern: changeOfMode,
  };
}

/** A change of key, as "C major → C minor", or a way of making one, as "C major → C minor (sequential)". */
const CHANGE = /^(.+) → (.+?)(?: \((sequential|monophonic)\))?$/u;

/** A way of making a change of mode in words. The words avoid "sequence", which would make a narrow bar name it as a sequence alone. */
const TECHNIQUE_WORDS: Readonly<Record<string, string>> = {
  sequential: "a sequential change of mode",
  monophonic: "a change of mode in a single line",
};

/** What a closer look at a key says where it follows a key with the same tonic in the other mode. */
export function modeChangeSentence(key: Key, before: Key): string {
  const [own, earlier] = [keyName(key), keyName(before)];
  return `${own} has the same tonic as ${earlier}, the note ${tonicNameOf(key)}, so moving from ${earlier} to ${own} changes only the mode, ${modesOf(before, key)}. ${NOT_A_CHANGE_OF_KEY}`;
}

const NOT_A_CHANGE_OF_KEY = "This is a change of mode, not a change of key.";

/** The two modes in words, as "from major to minor". */
function modesOf(from: Key, to: Key): string {
  const [first, second] = [from, to].map((each) =>
    each.mode === "Major" ? "major" : "minor",
  );
  return `from ${first} to ${second}`;
}

function tonicNameOf(key: Key): string {
  return keyName(key).replace(/ (major|minor)$/, "");
}
