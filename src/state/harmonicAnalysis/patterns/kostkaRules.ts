/** General rules that only Kostka states, about patterns the catalog already names. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

const rule = (
  id: string,
  kind: GeneralRule["kind"],
  page: number,
  patternIds: readonly string[],
  statement: string,
): GeneralRule => ({
  id,
  statement,
  citation: kostka(page),
  patternIds,
  kind,
});

export const fourthDegreeFalls: GeneralRule = {
  ...rule(
    "fourth-degree-falls",
    "Succession",
    67,
    ["key-major", "key-minor"],
    "The fourth degree often moves down by step to the third, though far less regularly than the leading tone rises to the tonic.",
  ),
  strength: "Often",
};

export const sixFourUpperNotesFall: GeneralRule = {
  ...rule(
    "cadential-six-four-upper-notes-fall",
    "Succession",
    135,
    ["cadential-six-four"],
    "As the cadential six-four moves to V, the notes a sixth and a fourth above its bass, the first and third degrees, usually fall by step.",
  ),
  strength: "Usually",
};

export const loweredSixthFallsInMajor: GeneralRule = {
  ...rule(
    "lowered-sixth-falls-in-major",
    "Succession",
    358,
    ["key-major", "borrowed-chord"],
    "In a major key, lowering the sixth degree gives it a tendency to fall by half step to the fifth.",
  ),
  strength: "Usually",
};

export const alteredNoteGoesOn: GeneralRule = {
  ...rule(
    "altered-note-goes-on",
    "Succession",
    387,
    ["key-major", "key-minor"],
    "A note raised by an accidental is usually expected to go on up, and one lowered by an accidental to go on down.",
  ),
  strength: "Usually",
};

export const kostkaRules: readonly GeneralRule[] = [
  fourthDegreeFalls,
  sixFourUpperNotesFall,
  loweredSixthFallsInMajor,
  alteredNoteGoesOn,
  rule(
    "tonic-preceded-by-dominant",
    "Succession",
    98,
    ["tonic-function", "dominant-function"],
    "The tonic triad is most often preceded by V or V⁷.",
  ),
  rule(
    "iii-rare-in-major",
    "Frequency",
    101,
    ["diatonic-chord"],
    "In major, a bass on the third degree almost always carries I⁶ rather than iii; iii, when it comes, usually goes to vi. III is more common in minor.",
  ),
  rule(
    "vii-gives-way-to-v",
    "Succession",
    102,
    ["dominant-function"],
    "vii° usually stands in for V; where the two are side by side, V usually follows vii°.",
  ),
  rule(
    "iv-three-ways",
    "Succession",
    103,
    ["subdominant-function", "plagal-cadence"],
    "IV usually moves to V or vii°, or first to ii or ii⁶, or else to I.",
  ),
  rule(
    "normative-successions",
    "Succession",
    105,
    ["tonic-function", "subdominant-function", "dominant-function"],
    "In major, iii usually goes to vi or IV, vi to ii or IV, ii and IV to V or vii°, V and vii° to I, and I to any chord. These are norms, not rules.",
  ),
  rule(
    "minor-v-not-dominant",
    "Succession",
    105,
    ["passing-chord"],
    "The minor v, usually v⁶, has no dominant function: its lowered seventh degree falls to the sixth, usually in iv⁶.",
  ),
  rule(
    "seventh-chords-like-their-triads",
    "Succession",
    106,
    ["tonic-function"],
    "Seventh chords nearly always function as their triads do; the tonic seventh is the exception, losing the tonic's stability.",
  ),
  rule(
    "diminished-triad-in-first-inversion",
    "Style",
    117,
    ["triad-Diminished"],
    "Through much of the tonal era the diminished triad was used almost only in first inversion.",
  ),
  rule(
    "six-fours-are-stereotyped",
    "Frequency",
    133,
    ["cadential-six-four", "passing-six-four", "pedal-six-four"],
    "Apart from an arpeggiated or melodic bass, a second-inversion triad appears in three set uses: cadential, passing and pedal.",
  ),
  rule(
    "cadential-six-four-in-triple-meter",
    "Placement",
    136,
    ["cadential-six-four"],
    "In triple meter, where V falls on the third beat, the cadential I⁶₄ often falls on the weak second beat.",
  ),
  rule(
    "passing-six-four-weak-beat",
    "Placement",
    137,
    ["passing-six-four"],
    "The passing six-four usually falls on a weak beat; V⁶₄ and I⁶₄ are the most common.",
  ),
  rule(
    "root-position-iac-most-final",
    "Placement",
    147,
    [
      "inverted-imperfect-authentic-cadence",
      "leading-tone-imperfect-authentic-cadence",
    ],
    "The root-position imperfect authentic cadence sounds most final; inverted and leading-tone ones are almost always inside a passage, not at its end.",
  ),
  rule(
    "deceptive-then-authentic",
    "Succession",
    147,
    ["deceptive-progression", "authentic-cadence"],
    "A deceptive progression is often followed by an authentic cadence that completes the phrase.",
  ),
  rule(
    "suspensions-on-strong-beats",
    "Placement",
    195,
    ["suspension"],
    "The suspension is the main source of accented dissonance, and almost always falls on a strong beat or part of a beat.",
  ),
  rule(
    "common-suspensions",
    "Frequency",
    196,
    ["suspension", "bass-suspension"],
    "Most suspensions above the bass are 9–8, 7–6 or 4–3; the 2–3 is the bass suspension.",
  ),
  rule(
    "cadence-bass-decides-chord",
    "Placement",
    198,
    ["retardation", "suspension", "pedal-point"],
    "Where the bass reaches the tonic at an authentic cadence while upper voices still hold notes of V, the chord is I with suspensions or retardations above, not vii° or V⁷ over a pedal.",
  ),
  rule(
    "stepwise-tones-most-common",
    "Frequency",
    205,
    [
      "passing-tone",
      "neighbor-tone",
      "appoggiatura",
      "escape-tone",
      "neighbor-group",
    ],
    "Most embellishing tones move by step; those that leap are less common but more noticeable.",
  ),
  rule(
    "escape-tone-at-cadences",
    "Placement",
    207,
    ["escape-tone"],
    "Escape tones often decorate the second degree falling to the first at cadences, and often come in sequence along a scale.",
  ),
  rule(
    "pedal-on-tonic-or-dominant",
    "Placement",
    210,
    ["pedal-point"],
    "A pedal point is most often on the tonic or dominant, and most often near the end of a work.",
  ),
  rule(
    "modulations-i-v-and-i-iii",
    "Frequency",
    305,
    ["modulation"],
    "The most common modulations go from I to V in major and from i to III in minor.",
  ),
  rule(
    "pivot-smoother-when-cadence-delayed",
    "Succession",
    303,
    ["pivot-chord", "cadential-six-four"],
    "A modulation is smoother where the new key's V–I is delayed, as by a deceptive progression or a cadential six-four; V or vii° as the pivot sounds abrupt.",
  ),
  rule(
    "sequential-modulation-up-by-step",
    "Frequency",
    314,
    ["sequential-modulation"],
    "Sequential modulations that rise by step are very frequent.",
  ),
  rule(
    "common-tone-modulation-chromatic-mediant",
    "CoOccurrence",
    321,
    ["common-tone-modulation", "chromatic-mediant-relationship"],
    "The two chords linked by a common-tone modulation are usually chromatic mediants.",
  ),
  rule(
    "phrase-modulation",
    "Placement",
    322,
    ["abrupt-modulation"],
    "A direct modulation most often happens between phrases; one within a phrase is rare.",
  ),
  rule(
    "augmented-sixth-confirms-modulation",
    "Placement",
    383,
    ["augmented-sixth-chord", "modulation"],
    "An augmented sixth chord often comes just after a modulation, confirming the new key.",
  ),
  rule(
    "substituted-sixth-leaps-to-tonic",
    "Succession",
    420,
    ["dominant-with-substituted-sixth"],
    "The substituted sixth is usually in the top voice, reached by step from the second degree and left by a leap down to the tonic.",
  ),
  rule(
    "ct-diminished-seventh-or-applied",
    "Succession",
    432,
    ["common-tone-diminished-seventh", "secondary-leading-tone"],
    "A diminished seventh chord followed by I or I⁶ is a common-tone diminished seventh; followed by V or I⁶₄ it is vii°⁷/V.",
  ),
  rule(
    "major-mediant-chains-commoner",
    "Frequency",
    446,
    ["mediant-chain"],
    "Mediant chains of major triads are more common than those of minor ones, and chains by major thirds more common than chains by minor thirds.",
  ),
];
