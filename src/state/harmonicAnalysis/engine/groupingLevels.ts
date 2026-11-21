/**
 * The two levels at which the analysis groups the music, each heard as its own path of units through the passage.
 * Level 1 is the phrase: a group of about four measures, which may end with any cadence (Caplin, Cadence, p. 17),
 * and which one listener may hear as a phrase where another hears a subphrase (Kostka, Payne & Almén, p. 151).
 * Level 2 is the cadenced group: one or more consecutive phrases that a structural cadence closes, a half or an authentic cadence
 * ending a theme or a part of one, such as an antecedent or a consequent (Caplin, Cadence, p. 16, after Lerdahl & Jackendoff's "cadenced group").
 * A boundary of the higher level falls on a boundary of the lower one (Lerdahl & Jackendoff's GWFR 4, as Temperley gives it,
 * The Cognition of Basic Musical Structures, p. 61), so cadenced groups begin where phrases may begin and end where phrases end.
 */
import type {
  CadenceHypothesis,
  GroupingHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadencedGroup,
  cadencedGroupBegun,
  isPostcadential,
  isStructuralCadence,
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const phraseConditions = {
  cadence: "It ends with a cadence.",
  noCadenceInside: "No other cadence ends inside it.",
  noReturnInside:
    "It does not begin again as it began right after a cadence inside it, as the second phrase of a parallel period would.",
  noReturnAtGoal:
    "The music at its goal does not begin again as the phrase began, as the next phrase would, unless the goal comes at the start of a measure, where the next phrase may begin on it.",
  pause:
    "The melody pauses where it ends, on a note at least a beat long and no shorter than the one before.",
  structuralGoal:
    "It ends with a perfect authentic cadence, an imperfect authentic one in root position, or a half cadence, rather than only with a weaker cadence of the kinds heard inside phrases.",
  begun: "It begins where the passage does, or where a phrase before it ends.",
  noCadenceYet:
    "The music has not gone on past a cadence that would close a phrase of typical length from here.",
} as const;

export const cadencedGroupConditions = {
  cadence:
    "It ends with a perfect authentic cadence, an imperfect authentic one in root position, or a half cadence, where a phrase ends.",
  noCadenceInside:
    "No other cadence of those kinds ends inside it; weaker cadences inside end only its phrases.",
  noReturnInside:
    "It does not begin again as it began right after such a cadence inside it, as the consequent of a parallel period would.",
  noReturnAtGoal:
    "The music at its goal does not begin again as the group began, unless the goal comes at the start of a measure, where the next group may begin on it.",
  pause: phraseConditions.pause,
  begun:
    "It begins where the passage does, or where a phrase begins after a group before it ends.",
  noCadenceYet:
    "The music has not gone on past a cadence of those kinds that would close a group of typical length from here.",
} as const;

/** The conditions a unit of a level is checked against, as the costs of a path read them. */
export type UnitConditions = Readonly<{
  cadence: string;
  noCadenceInside: string;
  noReturnInside: string;
  noReturnAtGoal: string;
  pause: string;
  /** For a level whose units may end with a weaker cadence, the condition that they end with a structural one instead. */
  structuralGoal?: string;
  begun: string;
  noCadenceYet: string;
}>;

/** What tells the units of one level of grouping from those of the other. */
export type GroupingLevel = Readonly<{
  kind: GroupingHypothesis["kind"];
  /** The pattern of a unit heard to its cadence, and of one under way. */
  closed: Pattern;
  underWay: Pattern;
  /** How the ids of its units begin. */
  idPrefix: string;
  label: string;
  claims: Readonly<{ one: string; several: string; underWay: string }>;
  conditions: UnitConditions;
  /** Whether a cadence may end a unit of the level, count against one it ends inside, or be passed by one under way. */
  isClosing: (cadence: CadenceHypothesis) => boolean;
}>;

export const phraseLevel: GroupingLevel = {
  kind: "Phrase",
  closed: phrase,
  underWay: phraseBegun,
  idPrefix: "phrase",
  label: "Phrase",
  claims: {
    one: "A phrase, ending with a cadence heard at its goal.",
    several: "A phrase, ending with one of the cadences heard at its goal.",
    underWay: "A phrase begins here and has not reached its cadence yet.",
  },
  conditions: phraseConditions,
  isClosing: () => true,
};

/**
 * Only a structural cadence closes a cadenced group (Kostka, Payne & Almén, pp. 147–148; Caplin, Cadence, p. 16).
 * A cadence of limited scope inside one ends a phrase within it and does not close the group around it (Caplin, Cadence, pp. 36–37).
 */
export const cadencedGroupLevel: GroupingLevel = {
  kind: "CadencedGroup",
  closed: cadencedGroup,
  underWay: cadencedGroupBegun,
  idPrefix: "cadenced-group",
  label: "Cadenced group",
  claims: {
    one: "One or more phrases, closed by a structural cadence at the goal.",
    several:
      "One or more phrases, closed by one of the structural cadences at the goal.",
    underWay:
      "A group of phrases begins here and has not reached a structural cadence yet.",
  },
  conditions: cadencedGroupConditions,
  isClosing: isStructuralCadence,
};

/** The level a unit of grouping stands at. */
export function levelOf(unit: GroupingHypothesis): GroupingLevel {
  return unit.kind === "Phrase" ? phraseLevel : cadencedGroupLevel;
}

/** Whether the unit is one under way, not yet heard to its cadence. */
export function isUnderWay(unit: GroupingHypothesis): boolean {
  return unit.pattern === levelOf(unit).underWay;
}

/** Whether the unit is one heard to its cadence: a phrase or cadenced group, or a postcadential unit at the level of cadenced groups. */
export function isClosedUnit(unit: GroupingHypothesis): boolean {
  return unit.pattern === levelOf(unit).closed || isPostcadential(unit.pattern);
}

export const closingSectionConditions = {
  follows:
    "It begins where a group ends with a perfect authentic cadence, and prolongs the tonic that cadence reached.",
  cadence:
    "It ends with an authentic cadence in the key of that perfect authentic cadence, within four measures of its start.",
  noCadenceInside:
    "No cadence in another key, and no half cadence, ends inside it.",
} as const;

export const standingOnTheDominantConditions = {
  follows:
    "It begins where a group ends with a half cadence on V in root position, and prolongs that dominant.",
  cadence:
    "It ends with that dominant restated as a half cadence in the same key, within four measures of its start.",
  noCadenceInside:
    "No other cadence of that key ends inside it, so the dominant does not move on to the tonic.",
} as const;
