/** The conditions that bring an unlikely chord, phrase or cadenced group back to be weighed again (see `reevaluation.ts`). */
export const reevaluationConditions = {
  chordResolution:
    "A note of its span that waits to resolve, an embellishing tone or a chordal seventh, is followed in its line within its reach.",
  dominantResolution:
    "The root of the chord it leads to as a dominant is struck as it ends.",
  chordFollowing: "Another chord is heard beginning where it ends.",
  phrasePairing:
    "A later phrase is heard to its cadence, which decides whether the two make a period.",
  groupPairing:
    "A later group of phrases is heard to its structural cadence, which decides how the two groups compare.",
} as const;
