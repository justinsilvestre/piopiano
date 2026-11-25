/**
 * The relation in which the chord a rule offers behind another stands to the chord preferred: the other side of which decision about the same notes the rule takes.
 * The relations follow Temperley, *The Cognition of Basic Musical Structures*, pp. 219–222, where a harmonic analysis is ambiguous
 * because the rules for chord tones and ornaments pull against the rule for placing changes on strong beats.
 */

/** The group that holds every copy, whatever its rule. */
export const ALL_COPIES = "All copies";

export const RELATIONS = [
  "The same notes, another chord",
  "The same chord, another beginning or end",
  "A note heard the other way",
  "Too few notes to name a chord",
] as const;

type Relation = (typeof RELATIONS)[number] | "Another relation";

/** The rules of `chordsBehind/` by relation, in the order the summary lists them. */
export const RULES_BY_RELATION: Readonly<
  Record<(typeof RELATIONS)[number], readonly string[]>
> = {
  "The same notes, another chord": [
    "oneFunction",
    "setAside",
    "dominantSeventh",
    "seventhFromTriad",
    "rootAndSeventh",
    "triadBeforeSeventh",
    "augmentedSixth",
  ],
  "The same chord, another beginning or end": [
    "earlierBeat",
    "loneBeat",
    "arpeggiatedSeventh",
    "oldChordThroughBeat",
    "oldChordThroughLeap",
  ],
  "A note heard the other way": [
    "embellishingChord",
    "withoutDissonance",
    "oneMember",
  ],
  "Too few notes to name a chord": ["loneLine", "loneLeadingTone"],
};

export function relationOf(rule: string): Relation {
  return (
    RELATIONS.find((relation) => RULES_BY_RELATION[relation].includes(rule)) ??
    "Another relation"
  );
}
