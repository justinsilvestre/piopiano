/** General rules about harmonic functions, progressions, and cadences. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein, kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const predominantLeadsToDominant: GeneralRule = {
  id: "predominant-leads-to-dominant",
  statement:
    "A subdominant chord such as ii or IV normally goes on to V, or to vii° in its place.",
  citation: kostka(99),
  patternIds: ["subdominant-function", "dominant-function"],
  kind: "Succession",
  strength: "Usually",
};

export const newKeyConfirmedByCadence: GeneralRule = {
  id: "new-key-confirmed-by-cadence",
  statement:
    "A change to a new key is confirmed by an authentic cadence in that key; a few chords in another key with no such cadence are heard as a tonicization.",
  citation: burstein(380),
  patternIds: ["modulation", "authentic-cadence", "tonicization"],
  kind: "Succession",
  strength: "Usually",
};

export const returnToMainKey: GeneralRule = {
  id: "return-to-main-key",
  statement:
    "A piece that moves to another key normally goes on to return to its main key by the end.",
  citation: burstein(387),
  patternIds: ["modulation"],
  kind: "Succession",
  strength: "Usually",
};

export const sequenceOverridesFunction: GeneralRule = {
  id: "sequence-overrides-function",
  statement:
    "Once a sequence starts, its pattern is expected to continue, so inside it chord successions follow the pattern rather than the functions of the chords, and successions unusual elsewhere may occur.",
  citation: burstein(305),
  patternIds: [
    "sequence",
    "tonic-function",
    "subdominant-function",
    "dominant-function",
  ],
  kind: "Succession",
};

export const functionRules: readonly GeneralRule[] = [
  predominantLeadsToDominant,
  newKeyConfirmedByCadence,
  returnToMainKey,
  {
    id: "mediant-substitutes-for-first-inversion-tonic",
    statement:
      "III and VII are rare in simple diatonic settings. iii in root position shares its bass and two notes with I⁶, and occasionally takes its place.",
    citation: burstein(294),
    patternIds: ["diatonic-chord", "tonic-function"],
    kind: "Frequency",
  },
  {
    id: "subtonic-leads-to-relative-major",
    statement:
      "In minor, the subtonic VII, built on the unraised seventh degree, most often leads to the relative major, and even when it goes straight to V it usually hints at a change of key.",
    citation: burstein(300),
    patternIds: ["diatonic-chord", "key-minor", "modulation"],
    kind: "Succession",
  },
  {
    id: "sequence-placement",
    statement:
      "Sequences usually occur in the middle of a phrase, and are especially common in the middle section of a piece. A harmonic sequence typically repeats a two-chord pattern.",
    citation: burstein(304),
    patternIds: ["sequence"],
    kind: "Placement",
  },
  sequenceOverridesFunction,
  {
    id: "parallel-sixths-with-suspensions",
    statement:
      "Sequences of falling parallel sixth chords are often decorated with suspensions.",
    citation: burstein(314),
    patternIds: ["parallel-sixth-chords-sequence", "suspension"],
    kind: "CoOccurrence",
  },
  {
    id: "passing-six-four-over-second-degree",
    statement:
      "A passing six-four may appear over any degree in the bass, but most often over the second.",
    citation: burstein(324),
    patternIds: ["passing-six-four"],
    kind: "Frequency",
  },
  {
    id: "passing-subdominant-sixth",
    statement:
      "A common passing chord is IV⁶ in the middle of a bass rising by step from V to V⁶. It is not a dominant moving to a subdominant, since V moves through IV⁶ to V⁶.",
    citation: burstein(333),
    patternIds: ["passing-chord", "subdominant-function"],
    kind: "Frequency",
  },
  {
    id: "passing-dominant-sixth",
    statement:
      "Another common passing chord is V⁶ in a bass falling by step from I to vi or IV⁶. It does not act as a dominant, so in minor it usually appears as a minor v⁶.",
    citation: burstein(334),
    patternIds: ["passing-chord", "dominant-function"],
    kind: "Frequency",
  },
  {
    id: "tonicization-needs-accidental",
    statement:
      "Treating a note other than the tonic as a tonic for a moment almost always requires an accidental.",
    citation: burstein(341),
    patternIds: ["tonicization", "secondary-dominant"],
    kind: "CoOccurrence",
  },
  {
    id: "applied-leading-tone-resolves",
    statement:
      "The root of an applied leading-tone chord acts as a leading tone: it is not doubled, and in an outer voice it resolves up by step.",
    citation: burstein(363),
    patternIds: ["secondary-leading-tone", "tonicization"],
    kind: "CoOccurrence",
  },
  {
    id: "cadential-six-four-not-after-dominant",
    statement:
      "Any tonic or subdominant chord may come before a cadential six-four, but since it delays V, it does not follow a dominant harmony.",
    citation: burstein(228),
    patternIds: ["cadential-six-four", "dominant-function"],
    kind: "Succession",
  },
  {
    id: "cadential-six-four-anywhere",
    statement:
      "A cadential six-four often embellishes the V of a half or authentic cadence, but despite its name it may appear anywhere in a phrase.",
    citation: burstein(236),
    patternIds: ["cadential-six-four", "half-cadence", "authentic-cadence"],
    kind: "Placement",
  },
  {
    id: "subdominant-to-tonic-weaker",
    statement:
      "IV typically moves on to V, but it can go straight to I or I⁶. Lacking a leading tone, IV–I confirms the tonic less strongly than V–I.",
    citation: burstein(239),
    patternIds: ["subdominant-function", "tonic-subdominant-tonic"],
    kind: "Succession",
  },
  {
    id: "plagal-melody",
    statement:
      "When IV moves to I, the melody usually steps down or stays on the tonic; it rarely rises.",
    citation: burstein(242),
    patternIds: ["tonic-subdominant-tonic", "plagal-cadence"],
    kind: "CoOccurrence",
  },
  {
    id: "plagal-placement",
    statement:
      "IV–I typically comes toward the beginning of a phrase, embellishing the tonic. It sometimes comes right after a strong perfect authentic cadence, confirming the ending.",
    citation: burstein(243),
    patternIds: ["plagal-cadence", "perfect-authentic-cadence"],
    kind: "Placement",
  },
  {
    id: "minor-half-cadence-from-iv",
    statement: "In minor keys, iv often comes before the V of a half cadence.",
    citation: burstein(255),
    patternIds: ["phrygian-cadence", "half-cadence", "key-minor"],
    kind: "Succession",
  },
  {
    id: "supertonic-seventh-inversion",
    statement:
      "ii⁷ usually appears in first inversion, as ii⁶₅, and IV⁷ in root position or first inversion; the seventh of each resolves down by step.",
    citation: burstein(261),
    patternIds: [
      "subdominant-function",
      "seventh-MinorSeventh",
      "seventh-MajorSeventh",
    ],
    kind: "Frequency",
  },
  {
    id: "submediant-leads-to-subdominant",
    statement:
      "vi frequently leads to I⁶, and far more often to a subdominant chord than to a dominant one.",
    citation: burstein(272),
    patternIds: ["diatonic-chord", "subdominant-function"],
    kind: "Succession",
  },
  {
    id: "deceptive-extends-phrase",
    statement:
      "A deceptive progression is often used not to end a phrase but to extend it for a few measures until the true cadence arrives.",
    citation: kostka(147),
    patternIds: ["deceptive-cadence", "phrase"],
    kind: "Placement",
  },
  {
    id: "pedal-placement",
    statement:
      "A pedal point usually lies in the bass, near the start or end of a piece or a large section, embellishing a tonic or dominant chord heard at both its ends.",
    citation: burstein(286),
    patternIds: ["pedal-point"],
    kind: "Placement",
  },
  {
    id: "dominant-seventh-after-triad",
    statement:
      "V often moves to V⁷, which makes the dominant's need to resolve more urgent; V⁷ moving back to V is avoided, since its seventh would not resolve. V then V⁷ is usually labelled simply V⁸⁻⁷.",
    citation: burstein(168),
    patternIds: ["dominant-function", "seventh-DominantSeventh"],
    kind: "Succession",
  },
  {
    id: "first-inversions-mid-phrase",
    statement:
      "I⁶ and V⁶ appear toward the beginning or middle of a phrase rather than at its end, giving the bass more motion.",
    citation: burstein(175),
    patternIds: ["tonic-function", "dominant-function", "phrase"],
    kind: "Placement",
  },
  {
    id: "first-inversion-tonic-to-cadence",
    statement:
      "I⁶ may be followed by any harmony, and frequently leads to V in root position in a half or authentic cadence.",
    citation: burstein(176),
    patternIds: ["tonic-function", "authentic-cadence", "half-cadence"],
    kind: "Succession",
  },
  {
    id: "evaded-cadence-melody",
    statement:
      "An evaded cadence often comes with a sudden shift or break in the melody.",
    citation: burstein(177),
    patternIds: ["evaded-cadence"],
    kind: "CoOccurrence",
  },
  {
    id: "inverted-dominant-sevenths-resolve",
    statement:
      "V⁶₅, with the leading tone in the bass, resolves to I in root position, and V⁴₂, with the seventh in the bass, resolves to I⁶, so that the bass resolves as its tendency tone must.",
    citation: burstein(187),
    patternIds: [
      "dominant-function",
      "seventh-DominantSeventh",
      "tonic-function",
    ],
    kind: "Succession",
  },
  {
    id: "inverted-dominant-sevenths-embellish",
    statement:
      "V⁶₅ and V⁴₂ often move to the tonic with neighbor or incomplete-neighbor motion in the bass, and may be heard as embellishing the tonic harmony.",
    citation: burstein(191),
    patternIds: ["dominant-function", "tonic-function"],
    kind: "Succession",
  },
  {
    id: "embellishing-dominants-not-at-cadences",
    statement:
      "V⁴₃ and vii°⁶ usually lead to I or I⁶ with stepwise motion in every voice, so they embellish the tonic and do not appear at cadences.",
    citation: burstein(198),
    patternIds: [
      "passing-dominant-chord",
      "neighbor-dominant-chord",
      "authentic-cadence",
    ],
    kind: "Placement",
  },
  {
    id: "subdominant-not-phrase-end",
    statement:
      "IV, ii⁶, and ii⁶₅ do not end a phrase, but they lead very effectively to a root-position dominant in an authentic or half cadence.",
    citation: burstein(215),
    patternIds: ["subdominant-function", "authentic-cadence", "half-cadence"],
    kind: "Placement",
  },
  {
    id: "subdominant-secures-key",
    statement:
      "Tonic, subdominant, dominant, tonic uses every note of the key, so it typically establishes the key more securely than tonic, dominant, tonic.",
    citation: burstein(212),
    patternIds: ["subdominant-function", "key-major", "key-minor"],
    kind: "CoOccurrence",
  },
  {
    id: "four-before-two",
    statement:
      "Before V, IV may be followed by ii⁶, which together elaborate a single subdominant harmony; ii⁶ followed by IV is far less common.",
    citation: burstein(216),
    patternIds: ["subdominant-function"],
    kind: "Succession",
  },
  {
    id: "phrase-begins-on-tonic",
    statement:
      "A phrase typically begins with the tonic triad in root position.",
    citation: burstein(112),
    patternIds: ["phrase", "tonic-function"],
    kind: "Placement",
  },
  {
    id: "phrase-ends-in-cadence",
    statement:
      "A phrase almost always ends either with V or V⁷ in root position moving to I in root position, or on V in root position.",
    citation: burstein(112),
    patternIds: ["phrase", "authentic-cadence", "half-cadence"],
    kind: "Placement",
  },
  {
    id: "common-cadences",
    statement:
      "The half cadence and the perfect and imperfect authentic cadences are by far the most common cadences. Authentic cadences sound more conclusive than half cadences, and perfect ones more than imperfect ones.",
    citation: burstein(113),
    patternIds: [
      "half-cadence",
      "perfect-authentic-cadence",
      "imperfect-authentic-cadence",
    ],
    kind: "Frequency",
  },
  {
    id: "tonic-dominant-tonic",
    statement:
      "A stable tonic very often moves to an unstable dominant and back to the tonic. Inversions of the tonic and dominant are especially likely in the middle of a phrase.",
    citation: burstein(115),
    patternIds: ["tonic-function", "dominant-function"],
    kind: "Succession",
  },
  {
    id: "subdominant-leads-to-dominant",
    statement:
      "A subdominant chord often leads to a dominant, after repeating or moving to another subdominant chord. A dominant moving to a subdominant is very unusual.",
    citation: burstein(117),
    patternIds: ["subdominant-function", "dominant-function"],
    kind: "Succession",
  },
  {
    id: "functional-patterns",
    statement:
      "Most tonal music can be heard as a series of tonic–dominant–tonic and tonic–subdominant–dominant–tonic patterns, and tonic–subdominant–tonic is also common.",
    citation: burstein(117),
    patternIds: ["tonic-function", "subdominant-function", "dominant-function"],
    kind: "Succession",
  },
];
