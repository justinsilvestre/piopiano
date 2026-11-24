/** The first phrase of the hand-written analysis of Clementi's Sonatina: C major is established and pauses on its dominant. */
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
  spanned,
  stronger,
  weaker,
} from "#state/harmonicAnalysis/authoring.ts";

const measure1: readonly MusicalEvent[] = [
  heard(
    at(1, 1),
    "C in both hands, two octaves apart, on the downbeat.",
    emerged(
      "key-C",
      from(1, 1),
      because(
        "KeySignature",
        0.15,
        "No sharps or flats: the signature of C major and of A minor.",
      ),
      because("MetricAccent", 0.1, "The piece opens on C in both hands."),
    ),
    emerged(
      "key-Am",
      from(1, 1),
      because(
        "KeySignature",
        0.15,
        "No sharps or flats: the signature of C major and of A minor.",
      ),
    ),
  ),
  heard(
    at(1, 2),
    "E in the melody, a third above the C.",
    emerged(
      "chord-C-1",
      from(1, 1),
      because(
        "TriadOutlined",
        0.2,
        "C and E are the root and third of a C-major triad.",
      ),
      because("BassSupport", 0.15, "C is the lowest note."),
    ),
    emerged(
      "chord-Am-1",
      from(1, 1),
      because(
        "TriadOutlined",
        0.2,
        "C and E are also the third and fifth of an A-minor triad.",
      ),
    ),
  ),
  heard(at(1, 2.5), "The melody returns to C."),
  heard(
    at(1, 3),
    "G in the melody, below the C.",
    stronger(
      "chord-C-1",
      because(
        "TriadOutlined",
        0.3,
        "C, E, and G, heard one after another, make a complete C-major triad.",
      ),
    ),
    spanned(
      "Weakening",
      "chord-Am-1",
      between(at(1, 1), at(1, 3)),
      because(
        "UnexplainedNotes",
        -0.15,
        "G does not belong to an A-minor triad.",
      ),
    ),
    stronger(
      "key-C",
      following(
        "chord-C-1",
        0.1,
        "A C-major triad is the tonic chord of C major.",
      ),
    ),
    weaker(
      "key-Am",
      because(
        "ScaleMembership",
        -0.05,
        "Music in A minor usually raises G to G♯. This G is natural.",
      ),
    ),
    emerged(
      "key-F",
      from(1, 1),
      following(
        "chord-C-1",
        0.15,
        "A C-major triad could also be the dominant chord of F major.",
      ),
    ),
    proposed(
      "numeral-I-1",
      following(
        "key-C",
        0.3,
        "If the key is C major, this harmony is its tonic.",
      ),
    ),
  ),
  heard(at(1, 4), "G again."),
];

const measure2: readonly MusicalEvent[] = [
  heard(
    at(2, 1),
    "C in both hands again: the measure begins like the first.",
    stronger(
      "chord-C-1",
      because("BassSupport", 0.1, "The bass comes back to C."),
    ),
    stronger(
      "key-C",
      because(
        "RecurringPattern",
        0.05,
        "The same figure on C starts a second measure.",
      ),
    ),
  ),
  heard(at(2, 2), "E in the melody."),
  heard(at(2, 2.5), "C in the melody."),
  heard(at(2, 3), "G in the melody."),
  heard(
    at(2, 4),
    "G an octave higher: the melody leaps up instead of repeating its low G.",
    stronger(
      "chord-C-1",
      because(
        "TriadOutlined",
        0.1,
        "Two full measures have used only C, E, and G.",
      ),
    ),
    stronger(
      "key-C",
      because(
        "Continuity",
        0.1,
        "Two measures of one chord give it the weight of a tonic.",
      ),
    ),
    stronger(
      "numeral-I-1",
      following("key-C", 0.15, "C major is gaining support as the key."),
    ),
  ),
];

const measure3: readonly MusicalEvent[] = [
  heard(
    at(3, 1),
    "F in the melody, a step below the G, over C in the bass.",
    emerged(
      "chord-F-3",
      from(3, 1),
      because(
        "MetricAccent",
        0.2,
        "F falls on the downbeat, where a chord tone is expected.",
      ),
      because(
        "TriadOutlined",
        0.15,
        "F and C are the root and fifth of an F-major triad.",
      ),
    ),
    weaker(
      "chord-C-1",
      because(
        "UnexplainedNotes",
        -0.1,
        "F does not belong to a C-major triad.",
      ),
    ),
    emerged(
      "passing-F-3",
      between(at(3, 1), at(3, 1.5)),
      because("StepwiseMotion", 0.25, "F is reached by step from G."),
    ),
  ),
  heard(
    at(3, 1.5),
    "E, a step below the F.",
    stronger(
      "passing-F-3",
      because(
        "StepwiseMotion",
        0.4,
        "G, F, E: the F connects two notes of the C-major triad by step.",
      ),
    ),
    spanned(
      "Weakening",
      "chord-F-3",
      between(at(3, 1), at(3, 1.5)),
      because(
        "UnexplainedNotes",
        -0.2,
        "The F moves straight on to E, which belongs to the C-major chord and not to the F-major chord.",
      ),
    ),
    stronger(
      "chord-C-1",
      following(
        "passing-F-3",
        0.1,
        "With the F heard as a passing tone, nothing speaks against the C-major harmony.",
      ),
    ),
  ),
  heard(
    at(3, 2),
    "D, another step down.",
    emerged(
      "passing-D-3",
      between(at(3, 2), at(3, 2.5)),
      because(
        "StepwiseMotion",
        0.3,
        "D is reached by step from E and does not belong to a C-major triad.",
      ),
    ),
  ),
  heard(
    at(3, 2.5),
    "C: the melody has stepped all the way down from G.",
    stronger(
      "passing-D-3",
      because(
        "StepwiseMotion",
        0.5,
        "E, D, C: the D connects two notes of the C-major triad by step.",
      ),
    ),
    stronger(
      "passing-F-3",
      because(
        "StepwiseMotion",
        0.15,
        "The run from G down to C touches every note of the C-major triad, with F and D between them.",
      ),
    ),
    weaker(
      "chord-F-3",
      because(
        "UnexplainedNotes",
        -0.05,
        "The run settles on C, and no A has sounded to complete an F-major chord.",
      ),
    ),
  ),
  heard(
    at(3, 3),
    "B in the melody, a half step below the C, as the bass plays its C again.",
    emerged(
      "neighbor-B-3",
      between(at(3, 3), at(3, 3.5)),
      because(
        "StepwiseMotion",
        0.2,
        "B is a half step below the C just heard.",
      ),
      because(
        "BassSupport",
        0.1,
        "The bass repeats C, so the harmony has probably not changed.",
      ),
    ),
    spanned(
      "Weakening",
      "key-F",
      between(at(1, 1), at(3, 3)),
      because(
        "ScaleMembership",
        -0.15,
        "B natural does not belong to F major, which has B♭.",
      ),
    ),
    stronger(
      "key-C",
      because(
        "ScaleMembership",
        0.1,
        "B natural rules out F major and F natural rules out G major, the two keys closest to C major.",
      ),
    ),
    stronger("chord-C-1", because("BassSupport", 0.05, "The bass repeats C.")),
  ),
  heard(
    at(3, 3.5),
    "Back to C.",
    stronger(
      "neighbor-B-3",
      because(
        "NeighborMotion",
        0.5,
        "C, B, C: the B leaves the C by step and comes straight back.",
      ),
    ),
  ),
  heard(
    at(3, 4),
    "B again.",
    emerged(
      "neighbor-B-3b",
      between(at(3, 4), at(3, 4.5)),
      because(
        "RecurringPattern",
        0.5,
        "The same figure as on the beat before.",
      ),
    ),
  ),
  heard(
    at(3, 4.5),
    "And back to C.",
    stronger(
      "neighbor-B-3b",
      because("NeighborMotion", 0.3, "C, B, C once more."),
    ),
  ),
];

const measure4: readonly MusicalEvent[] = [
  heard(
    at(4, 1),
    "D in the melody. The bass moves down to G.",
    emerged(
      "chord-G-4",
      from(4, 1),
      because(
        "BassMotion",
        0.25,
        "The bass leaves C for the first time, for G.",
      ),
      because(
        "TriadOutlined",
        0.2,
        "G and D are the root and fifth of a G-major triad.",
      ),
    ),
    ended(
      "chord-C-1",
      between(at(1, 1), at(4, 1)),
      because("BassMotion", 0, "The C-major harmony ends as the bass moves."),
    ),
    proposed(
      "numeral-V-4",
      following(
        "chord-G-4",
        0.35,
        "In C major, a G-major harmony is the dominant.",
      ),
    ),
  ),
  heard(
    at(4, 1.5),
    "C, a step below the D.",
    emerged(
      "passing-C-4",
      between(at(4, 1.5), at(4, 2)),
      because(
        "StepwiseMotion",
        0.3,
        "C is reached by step from D and does not belong to a G-major triad.",
      ),
    ),
  ),
  heard(
    at(4, 2),
    "B.",
    stronger(
      "passing-C-4",
      because(
        "StepwiseMotion",
        0.5,
        "D, C, B: the C connects two notes of the G-major triad by step.",
      ),
    ),
    stronger(
      "chord-G-4",
      because(
        "TriadOutlined",
        0.3,
        "G, B, and D make a complete G-major triad.",
      ),
    ),
    stronger(
      "numeral-V-4",
      following("chord-G-4", 0.2, "The G-major harmony is now complete."),
    ),
  ),
  heard(
    at(4, 2.5),
    "A.",
    emerged(
      "passing-A-4",
      between(at(4, 2.5), at(4, 3)),
      because(
        "StepwiseMotion",
        0.3,
        "A is reached by step from B and does not belong to a G-major triad.",
      ),
    ),
  ),
  heard(
    at(4, 3),
    "G in both hands. The melody holds it for a full beat.",
    stronger(
      "passing-A-4",
      because(
        "StepwiseMotion",
        0.5,
        "B, A, G: the A connects two notes of the G-major triad by step.",
      ),
    ),
    stronger(
      "chord-G-4",
      because("BassSupport", 0.15, "The run lands on G in both hands."),
    ),
    emerged(
      "cadence-half-4",
      from(4, 3),
      because(
        "MelodicPause",
        0.2,
        "After a measure and a half of eighth notes, the melody stops on a longer note.",
      ),
      because(
        "Cadence",
        0.2,
        "The harmony has moved from the tonic to the dominant and comes to rest there.",
      ),
    ),
    emerged(
      "phrase-1",
      from(1, 1),
      following("cadence-half-4", 0.35, "A cadence marks the end of a phrase."),
    ),
    stronger(
      "key-C",
      because(
        "Cadence",
        0.15,
        "Three measures on C and a pause on G: tonic and dominant of C major.",
      ),
    ),
    stronger(
      "numeral-V-4",
      following("key-C", 0.15, "C major is gaining support as the key."),
    ),
    stronger(
      "numeral-I-1",
      following("key-C", 0.25, "C major is gaining support as the key."),
    ),
  ),
  heard(
    at(4, 3.5),
    "F in the left hand, a step below its G, while the melody holds.",
    weaker(
      "cadence-half-4",
      because(
        "MelodicPause",
        -0.15,
        "The left hand does not rest: it sets off in eighth notes.",
      ),
    ),
    weaker(
      "phrase-1",
      following(
        "cadence-half-4",
        -0.1,
        "If this is no cadence, the phrase may not end here.",
      ),
    ),
    emerged(
      "passing-bass-4",
      between(at(4, 3.5), at(4, 4)),
      because(
        "StepwiseMotion",
        0.25,
        "F is reached by step from G and does not belong to a G-major triad.",
      ),
    ),
  ),
  heard(
    at(4, 4),
    "E in the left hand. The melody rests.",
    spanned(
      "Strengthening",
      "passing-bass-4",
      between(at(4, 3.5), at(4, 4.5)),
      because("StepwiseMotion", 0.2, "G, F, E: the bass is walking down."),
    ),
  ),
  heard(
    at(4, 4.5),
    "D in the left hand.",
    stronger(
      "passing-bass-4",
      because(
        "StepwiseMotion",
        0.3,
        "G, F, E, D: the F and E connect two notes of the G-major triad by step.",
      ),
    ),
  ),
];

export const events: readonly MusicalEvent[] = [
  ...measure1,
  ...measure2,
  ...measure3,
  ...measure4,
];
