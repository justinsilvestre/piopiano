/** The second phrase of the hand-written analysis of Clementi's Sonatina: the opening returns, an F♯ appears, and the phrase closes in G major. */
import type { MusicalEvent } from "#state/harmonicAnalysis/analysis.ts";
import {
  at,
  because,
  between,
  emerged,
  ended,
  following,
  from,
  heard,
  proposed,
  revised,
  spanned,
  stronger,
  weaker,
} from "#state/harmonicAnalysis/authoring.ts";

const measure5: readonly MusicalEvent[] = [
  heard(
    at(5, 1),
    "C in both hands: the opening figure begins again.",
    emerged(
      "phrase-2",
      from(5, 1),
      because(
        "RecurringPattern",
        0.5,
        "Measure 5 begins exactly like measure 1.",
      ),
    ),
    spanned(
      "Recovery",
      "cadence-half-4",
      between(at(4, 3), at(5, 1)),
      because(
        "RecurringPattern",
        0.5,
        "A fresh start in measure 5 shows that measure 4 was an ending. The left hand's run was a link back to the beginning.",
      ),
    ),
    spanned(
      "Recovery",
      "phrase-1",
      between(at(1, 1), at(5, 1)),
      following(
        "cadence-half-4",
        0.5,
        "With its cadence confirmed, the first phrase ends where the second begins.",
      ),
    ),
    emerged(
      "chord-C-5",
      from(5, 1),
      because(
        "RecurringPattern",
        0.4,
        "The same notes as measure 1, which were heard as C major.",
      ),
      because("BassSupport", 0.2, "The bass arrives on C."),
    ),
    ended(
      "chord-G-4",
      between(at(4, 1), at(5, 1)),
      because(
        "BassMotion",
        0,
        "The G-major harmony ends as the bass reaches C.",
      ),
    ),
    proposed(
      "numeral-I-5",
      because(
        "DominantToTonic",
        0.6,
        "The dominant of measure 4 is followed by the tonic.",
      ),
    ),
    stronger(
      "key-C",
      because(
        "DominantToTonic",
        0.1,
        "The pause on G is answered by a return to C.",
      ),
    ),
    stronger(
      "numeral-I-1",
      following("key-C", 0.1, "C major is gaining support as the key."),
    ),
    stronger(
      "numeral-V-4",
      following("key-C", 0.1, "C major is gaining support as the key."),
    ),
    stronger(
      "passing-bass-4",
      because(
        "StepwiseMotion",
        0.15,
        "G, F, E, D, C: the run arrives where it was heading.",
      ),
    ),
    spanned(
      "Weakening",
      "key-Am",
      between(at(1, 1), at(5, 1)),
      because(
        "UnexplainedNotes",
        -0.1,
        "Nothing in four measures has pointed to A minor.",
      ),
    ),
  ),
  heard(at(5, 2), "E in the melody."),
  heard(at(5, 2.5), "C in the melody."),
  heard(
    at(5, 3),
    "G in the melody.",
    stronger("chord-C-5", because("TriadOutlined", 0.15, "C, E, and G again.")),
    stronger(
      "numeral-I-5",
      following("chord-C-5", 0.15, "The C-major harmony is complete again."),
    ),
  ),
  heard(at(5, 4), "G again."),
];

const measure6: readonly MusicalEvent[] = [
  heard(
    at(6, 1),
    "E in the melody, over C an octave higher in the bass. Measure 2 began differently.",
    stronger(
      "chord-C-5",
      because(
        "BassSupport",
        0.1,
        "C is still in the bass, under another note of the C-major chord.",
      ),
    ),
  ),
  heard(at(6, 2), "G in the melody."),
  heard(at(6, 2.5), "E in the melody."),
  heard(at(6, 3), "C in the melody."),
  heard(
    at(6, 4),
    "F♯ in the bass, under E in the melody: the first note from outside C major.",
    weaker(
      "key-C",
      because(
        "ScaleMembership",
        -0.05,
        "F♯ does not belong to C major. One such note does not unsettle a key, but it is the note G major would need.",
      ),
    ),
    emerged(
      "chord-C-6",
      from(6, 4),
      because(
        "Continuity",
        0.35,
        "The melody keeps to C and E. The F♯ could be a decoration that leans up into the next bass note.",
      ),
    ),
    emerged(
      "chord-Fsharp-6",
      from(6, 4),
      because("BassSupport", 0.15, "F♯ is in the bass, on the beat."),
      because(
        "TriadOutlined",
        0.15,
        "F♯ and E, with the C just heard, belong to a seventh chord on F♯.",
      ),
    ),
    ended(
      "chord-C-5",
      between(at(5, 1), at(6, 4)),
      because(
        "BassMotion",
        0,
        "The C-major harmony is certain only until the bass moves to F♯.",
      ),
    ),
  ),
  heard(
    at(6, 4.5),
    "C in the melody, over the F♯.",
    stronger(
      "chord-Fsharp-6",
      because(
        "TriadOutlined",
        0.1,
        "F♯, E, and C have all sounded over this beat.",
      ),
    ),
  ),
];

const measure7: readonly MusicalEvent[] = [
  heard(
    at(7, 1),
    "D in the melody. The bass rises a half step from F♯ to G.",
    spanned(
      "Strengthening",
      "chord-Fsharp-6",
      between(at(6, 4), at(7, 1)),
      because(
        "LeadingTone",
        0.3,
        "F♯ rises a half step to G, as the leading tone of G would.",
      ),
    ),
    spanned(
      "Weakening",
      "chord-C-6",
      between(at(6, 4), at(7, 1)),
      because(
        "MetricAccent",
        -0.1,
        "The F♯ lasted a whole beat, under two notes that fit a chord built on it. That is a lot for a decoration.",
      ),
    ),
    emerged(
      "chord-G-7",
      from(7, 1),
      because("BassSupport", 0.3, "G is in the bass, on the downbeat."),
      because(
        "TriadOutlined",
        0.2,
        "G and D are the root and fifth of a G-major triad.",
      ),
    ),
    ended(
      "key-C",
      between(at(1, 1), at(7, 1)),
      because(
        "LeadingTone",
        0,
        "From here the music could be in either key, so C major is certain only up to this point.",
      ),
    ),
    emerged(
      "key-C-on",
      from(7, 1),
      because(
        "Continuity",
        0.55,
        "A key that is well established is kept until the evidence against it builds up. One F♯ is not enough.",
      ),
    ),
    emerged(
      "key-G",
      from(7, 1),
      because(
        "ScaleMembership",
        0.2,
        "The F♯ just heard is the one note that G major has and C major does not.",
      ),
      because(
        "LeadingTone",
        0.15,
        "It rose a half step to G, as the leading tone of G would.",
      ),
    ),
    proposed(
      "numeral-viiV-6",
      following(
        "chord-Fsharp-6",
        0.5,
        "In C major, a chord on F♯ that resolves to G is a secondary leading-tone chord: it points at the dominant.",
      ),
    ),
    proposed(
      "numeral-V-7",
      following(
        "chord-G-7",
        0.4,
        "If the key is still C major, G is its dominant.",
      ),
    ),
    proposed(
      "numeral-I-7",
      following(
        "chord-G-7",
        0.25,
        "If the key is now G major, G is its tonic.",
      ),
    ),
  ),
  heard(
    at(7, 1.5),
    "B in the melody.",
    stronger(
      "chord-G-7",
      because(
        "TriadOutlined",
        0.3,
        "G, B, and D make a complete G-major triad.",
      ),
    ),
  ),
  heard(
    at(7, 2),
    "C in both hands. The bass has dropped a fifth from G.",
    emerged(
      "chord-C-7",
      from(7, 2),
      because("BassSupport", 0.4, "C is in the bass and in the melody."),
    ),
    ended(
      "chord-G-7",
      between(at(7, 1), at(7, 2)),
      because("BassMotion", 0, "The G-major harmony ends as the bass moves."),
    ),
    proposed(
      "numeral-I-7b",
      following(
        "chord-C-7",
        0.3,
        "If the key is still C major, this is its tonic, though on a weak beat.",
      ),
    ),
    proposed(
      "numeral-IV-7",
      following(
        "chord-C-7",
        0.25,
        "If the key is now G major, a C-major chord is its subdominant, a step toward the dominant.",
      ),
    ),
  ),
  heard(
    at(7, 2.5),
    "A in the melody, a third below the C.",
    emerged(
      "chord-Am-7",
      from(7, 2),
      because(
        "TriadOutlined",
        0.4,
        "A and C over C in the bass: two notes of an A-minor triad, with its third in the bass.",
      ),
    ),
    weaker(
      "chord-C-7",
      because(
        "UnexplainedNotes",
        -0.05,
        "A does not belong to a C-major triad, and the melody leaped to it.",
      ),
    ),
    proposed(
      "numeral-ii6-7",
      following(
        "chord-Am-7",
        0.25,
        "If the key is now G major, an A-minor chord with C in the bass is ii⁶, the most common chord before a dominant.",
      ),
    ),
    proposed(
      "numeral-vi6-7",
      following(
        "chord-Am-7",
        0.2,
        "If the key is still C major, an A-minor chord with C in the bass is vi⁶.",
      ),
    ),
  ),
  heard(
    at(7, 3),
    "B in the melody. The bass steps up to D.",
    emerged(
      "chord-G-over-D-7",
      from(7, 3),
      because(
        "TriadOutlined",
        0.35,
        "B over D: two notes of a G-major triad, with its fifth in the bass.",
      ),
    ),
    spanned(
      "Weakening",
      "chord-C-7",
      between(at(7, 2), at(7, 3)),
      because(
        "UnexplainedNotes",
        -0.05,
        "The A was reached by a leap and never returned to a note of the C-major chord, so it is hard to hear as decoration.",
      ),
    ),
    spanned(
      "Strengthening",
      "chord-Am-7",
      between(at(7, 2), at(7, 3)),
      because(
        "UnexplainedNotes",
        0.05,
        "An A-minor chord accounts for both notes of the beat.",
      ),
    ),
  ),
  heard(
    at(7, 3.5),
    "G in the melody.",
    stronger(
      "chord-G-over-D-7",
      because(
        "TriadOutlined",
        0.25,
        "B and G over D make a complete G-major triad.",
      ),
    ),
    proposed(
      "numeral-I64-7",
      following(
        "chord-G-over-D-7",
        0.3,
        "If the key is now G major, a G-major chord with D in the bass is its tonic, in second inversion.",
      ),
    ),
  ),
  heard(
    at(7, 4),
    "A in the melody. The bass drops an octave but stays on D.",
    emerged(
      "chord-D-7",
      from(7, 4),
      because("BassSupport", 0.2, "D stays in the bass for a second beat."),
      because(
        "TriadOutlined",
        0.2,
        "A over D: the fifth and root of a D-major triad.",
      ),
    ),
    ended(
      "chord-G-over-D-7",
      between(at(7, 3), at(7, 4)),
      because(
        "TriadOutlined",
        0,
        "The melody leaves the notes of the G-major chord.",
      ),
    ),
    stronger(
      "key-G",
      because(
        "BassMotion",
        0.1,
        "G, C, then a long D: the bass is tracing the usual approach to a cadence in G.",
      ),
    ),
  ),
  heard(
    at(7, 4.5),
    "F♯ in the melody: a second F♯.",
    stronger(
      "chord-D-7",
      because(
        "TriadOutlined",
        0.25,
        "D, F♯, and A make a complete D-major triad.",
      ),
    ),
    proposed(
      "numeral-V-7b",
      following(
        "chord-D-7",
        0.4,
        "If the key is G major, D major is its dominant.",
      ),
    ),
    proposed(
      "numeral-VofV-7",
      following(
        "chord-D-7",
        0.35,
        "If the key is still C major, D major is the dominant of its dominant.",
      ),
    ),
    spanned(
      "Resegmentation",
      "numeral-V64-7",
      from(7, 3),
      because(
        "BassSupport",
        0.25,
        "D has been in the bass for both beats, so the dominant may have begun a beat earlier than it seemed.",
      ),
      because(
        "StepwiseMotion",
        0.25,
        "B and G each stepped down to a note of the D-major chord, A and F♯.",
      ),
    ),
    weaker(
      "numeral-I64-7",
      because(
        "StepwiseMotion",
        -0.1,
        "A tonic would not need to resolve. This chord's B and G moved straight down into the dominant.",
      ),
    ),
    spanned(
      "Reclassification",
      "cadential-64-7",
      between(at(7, 3), at(7, 4)),
      because(
        "StepwiseMotion",
        0.3,
        "B and G, heard a moment ago as chord tones, resolve down by step to A and F♯.",
      ),
      because(
        "MetricAccent",
        0.2,
        "They fall on the stronger beat and resolve on the weaker one.",
      ),
    ),
    stronger(
      "key-G",
      because(
        "ScaleMembership",
        0.1,
        "A second F♯, now in the melody, inside the dominant chord of G major.",
      ),
    ),
    weaker(
      "key-C-on",
      because(
        "UnexplainedNotes",
        -0.1,
        "Two chords from outside C major within five beats are a lot for the key to absorb.",
      ),
    ),
  ),
];

const measure8: readonly MusicalEvent[] = [
  heard(
    at(8, 1),
    "G in both hands on the downbeat. The bass moves from D up to G, and the melody's F♯ rises to G.",
    emerged(
      "chord-G-8",
      from(8, 1),
      because("BassSupport", 0.4, "G is in both hands, on the downbeat."),
      because(
        "BassMotion",
        0.2,
        "The bass rises a fourth, from D to G: from the root of one chord to the root of the next.",
      ),
    ),
    emerged(
      "cadence-authentic-8",
      from(8, 1),
      because(
        "DominantToTonic",
        0.3,
        "D major moves to G major, both with their roots in the bass.",
      ),
      because("LeadingTone", 0.15, "F♯ rises to G in the melody."),
      because(
        "MetricAccent",
        0.1,
        "The arrival is on a downbeat, with G at the top and the bottom.",
      ),
    ),
    emerged(
      "cadence-half-8",
      from(8, 1),
      because(
        "Cadence",
        0.3,
        "Heard in C major, this is another pause on the dominant, like measure 4.",
      ),
    ),
    stronger(
      "key-G",
      because("Cadence", 0.2, "A cadence is the strongest evidence for a key."),
    ),
    proposed(
      "numeral-I-8",
      following("key-G", 0.6, "If the key is G major, this is its tonic."),
    ),
    stronger(
      "numeral-V-7b",
      following(
        "key-G",
        0.2,
        "The cadence confirms G major, and D major as its dominant.",
      ),
    ),
    stronger(
      "numeral-ii6-7",
      following(
        "key-G",
        0.35,
        "ii⁶, V, I: beat 2 of measure 7 turns out to be the first step of the cadence.",
      ),
    ),
    stronger(
      "numeral-IV-7",
      following(
        "key-G",
        0.2,
        "With G major confirmed, a C-major chord here would be its subdominant.",
      ),
    ),
    revised(
      "Recontextualization",
      "numeral-I-7",
      following(
        "key-G",
        0.35,
        "With G major confirmed, the G-major harmony that began measure 7, first heard as the dominant of C major, was already the new tonic.",
      ),
    ),
    weaker(
      "key-C-on",
      because(
        "Cadence",
        -0.15,
        "The phrase lands on G with the weight of a tonic, not of a dominant waiting to resolve.",
      ),
    ),
    proposed(
      "numeral-V-8",
      following(
        "key-C-on",
        0.3,
        "If the key is still C major, this is its dominant.",
      ),
    ),
    weaker(
      "numeral-VofV-7",
      following(
        "key-C-on",
        -0.05,
        "C major has lost support for these measures.",
      ),
    ),
    weaker(
      "numeral-I-7b",
      following(
        "key-C-on",
        -0.1,
        "C major has lost support for these measures.",
      ),
    ),
    weaker(
      "numeral-vi6-7",
      following(
        "key-C-on",
        -0.05,
        "C major has lost support for these measures.",
      ),
    ),
    weaker(
      "numeral-V-7",
      following(
        "key-C-on",
        -0.1,
        "C major has lost support for these measures.",
      ),
    ),
    stronger(
      "numeral-V64-7",
      because(
        "Cadence",
        0.25,
        "A six-four over the dominant's bass note that resolves just before the tonic arrives is the usual way into a cadence.",
      ),
    ),
    stronger(
      "cadential-64-7",
      following(
        "numeral-V64-7",
        0.2,
        "Beats 3 and 4 of measure 7 are now best heard as one dominant.",
      ),
    ),
    stronger(
      "chord-Am-7",
      because(
        "Cadence",
        0.1,
        "ii⁶ is the most common chord to lead into the dominant at a cadence.",
      ),
    ),
    stronger(
      "phrase-2",
      following(
        "cadence-authentic-8",
        0.25,
        "A cadence closes the second phrase.",
      ),
    ),
    emerged(
      "period",
      from(1, 1),
      because(
        "RecurringPattern",
        0.4,
        "Both phrases begin with the same measure.",
      ),
      because(
        "Cadence",
        0.3,
        "The first phrase ends on a half cadence, the second with a stronger one.",
      ),
    ),
    ended(
      "chord-D-7",
      between(at(7, 4), at(8, 1)),
      because("BassMotion", 0, "The D-major harmony ends as the bass moves."),
    ),
    ended(
      "numeral-V64-7",
      between(at(7, 3), at(8, 1)),
      because("BassMotion", 0, "The dominant ends as the bass moves."),
    ),
  ),
  heard(
    at(8, 1.5),
    "A, a step above the G.",
    emerged(
      "passing-A-8",
      between(at(8, 1.5), at(8, 2)),
      because(
        "StepwiseMotion",
        0.3,
        "A is reached by step from G and does not belong to a G-major triad.",
      ),
    ),
  ),
  heard(
    at(8, 2),
    "B.",
    stronger(
      "passing-A-8",
      because(
        "StepwiseMotion",
        0.5,
        "G, A, B: the A connects two notes of the G-major triad by step.",
      ),
    ),
    stronger(
      "chord-G-8",
      because("TriadOutlined", 0.15, "G and B, over G in the bass."),
    ),
  ),
  heard(
    at(8, 2.5),
    "C.",
    emerged(
      "passing-C-8",
      between(at(8, 2.5), at(8, 3)),
      because(
        "StepwiseMotion",
        0.3,
        "C is reached by step from B and does not belong to a G-major triad.",
      ),
    ),
  ),
  heard(
    at(8, 3),
    "D.",
    stronger(
      "passing-C-8",
      because(
        "StepwiseMotion",
        0.5,
        "B, C, D: the C connects two notes of the G-major triad by step.",
      ),
    ),
    stronger(
      "chord-G-8",
      because(
        "TriadOutlined",
        0.15,
        "G, B, and D fall on the beats of the rising scale.",
      ),
    ),
  ),
  heard(
    at(8, 3.5),
    "E.",
    emerged(
      "passing-E-8",
      between(at(8, 3.5), at(8, 4)),
      because(
        "StepwiseMotion",
        0.3,
        "E is reached by step from D and does not belong to a G-major triad.",
      ),
    ),
  ),
  heard(
    at(8, 4),
    "F♯: the third one, this time as an ordinary step of the scale.",
    spanned(
      "Strengthening",
      "passing-E-8",
      between(at(8, 3.5), at(8, 4.5)),
      because(
        "StepwiseMotion",
        0.2,
        "D, E, F♯: the scale keeps climbing by step.",
      ),
    ),
    stronger(
      "key-G",
      because(
        "ScaleMembership",
        0.1,
        "A scale from G up to G that uses F♯ as a matter of course is the scale of G major.",
      ),
    ),
    stronger(
      "cadence-authentic-8",
      following("key-G", 0.15, "G major has gained support as the key."),
    ),
    weaker(
      "key-C-on",
      because(
        "ScaleMembership",
        -0.1,
        "Three F♯s, and no F natural since measure 4.",
      ),
    ),
    weaker(
      "cadence-half-8",
      following(
        "key-C-on",
        -0.1,
        "C major has lost support for these measures.",
      ),
    ),
  ),
  heard(
    at(8, 4.5),
    "G, an octave above where the scale began.",
    stronger(
      "passing-E-8",
      because(
        "StepwiseMotion",
        0.3,
        "D, E, F♯, G: the E and F♯ connect two notes of the G-major triad by step.",
      ),
    ),
  ),
];

export const events: readonly MusicalEvent[] = [
  ...measure5,
  ...measure6,
  ...measure7,
  ...measure8,
];
