/** The ways of hearing the opening of Clementi's Sonatina that the hand-written analysis considers. */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";

const keys: readonly Hypothesis[] = [
  {
    id: "key-C",
    layer: "Key",
    label: "C major",
    claim: "The passage opens in C major.",
  },
  {
    id: "key-Am",
    layer: "Key",
    label: "A minor",
    claim:
      "The passage opens in A minor, which shares C major's key signature.",
    rivals: ["key-C"],
  },
  {
    id: "key-F",
    layer: "Key",
    label: "F major",
    claim:
      "The passage opens in F major, with the C-major chord as its dominant.",
    rivals: ["key-C"],
  },
  {
    id: "key-C-on",
    layer: "Key",
    label: "C major",
    claim:
      "C major never leaves. The F♯s only make G, its dominant, sound stronger for a moment.",
    rivals: ["key-G"],
  },
  {
    id: "key-G",
    layer: "Key",
    label: "G major",
    claim: "The music changes key to G major at the start of measure 7.",
  },
];

const harmonies: readonly Hypothesis[] = [
  {
    id: "chord-C-1",
    layer: "Harmony",
    label: "C",
    claim: "The opening measures are one C-major harmony.",
  },
  {
    id: "chord-Am-1",
    layer: "Harmony",
    label: "Am",
    claim: "The opening C and E belong to an A-minor harmony.",
    rivals: ["chord-C-1"],
  },
  {
    id: "chord-F-3",
    layer: "Harmony",
    label: "F/C",
    claim: "Measure 3 begins with an F-major harmony over the C in the bass.",
    rivals: ["chord-C-1"],
  },
  {
    id: "chord-G-4",
    layer: "Harmony",
    label: "G",
    claim: "Measure 4 is a G-major harmony.",
  },
  {
    id: "chord-C-5",
    layer: "Harmony",
    label: "C",
    claim: "The C-major harmony returns in measure 5.",
  },
  {
    id: "chord-C-6",
    layer: "Harmony",
    label: "C",
    claim:
      "The C-major harmony lasts through measure 6. The F♯ in the bass only decorates the G that follows, leaning up into it.",
    rivals: ["chord-Fsharp-6"],
  },
  {
    id: "chord-Fsharp-6",
    layer: "Harmony",
    label: "F♯ø⁷",
    claim:
      "The last beat of measure 6 is a seventh chord on F♯, of which F♯, C, and E are heard.",
  },
  {
    id: "chord-G-7",
    layer: "Harmony",
    label: "G",
    claim: "Measure 7 begins with a G-major harmony.",
  },
  {
    id: "chord-C-7",
    layer: "Harmony",
    label: "C",
    claim: "Beat 2 of measure 7 is a C-major harmony, and the A decorates it.",
    rivals: ["chord-Am-7"],
  },
  {
    id: "chord-Am-7",
    layer: "Harmony",
    label: "Am/C",
    claim: "Beat 2 of measure 7 is an A-minor harmony with C in the bass.",
  },
  {
    id: "chord-G-over-D-7",
    layer: "Harmony",
    label: "G/D",
    claim: "Beat 3 of measure 7 sounds a G-major chord with D in the bass.",
  },
  {
    id: "chord-D-7",
    layer: "Harmony",
    label: "D",
    claim: "Beat 4 of measure 7 is a D-major harmony.",
  },
  {
    id: "chord-G-8",
    layer: "Harmony",
    label: "G",
    claim: "Measure 8 is a G-major harmony.",
  },
];

const functions: readonly Hypothesis[] = [
  {
    id: "numeral-I-1",
    layer: "Function",
    label: "C: I",
    claim: "The C-major harmony is the tonic of C major.",
    dependsOn: ["key-C", "chord-C-1"],
    sharesSpanWith: "chord-C-1",
  },
  {
    id: "numeral-V-4",
    layer: "Function",
    label: "V",
    claim: "The G-major harmony is the dominant of C major.",
    dependsOn: ["key-C", "chord-G-4"],
    sharesSpanWith: "chord-G-4",
  },
  {
    id: "numeral-I-5",
    layer: "Function",
    label: "I",
    claim: "The returning C-major harmony is the tonic of C major again.",
    dependsOn: ["key-C", "chord-C-5"],
    sharesSpanWith: "chord-C-5",
  },
  {
    id: "numeral-viiV-6",
    layer: "Function",
    label: "viiø⁷/V",
    claim:
      "In C major, the chord on F♯ is a secondary leading-tone chord: it leads to G, the dominant, the way a leading-tone chord leads to a tonic.",
    dependsOn: ["key-C", "chord-Fsharp-6"],
    sharesSpanWith: "chord-Fsharp-6",
  },
  {
    id: "numeral-V-7",
    layer: "Function",
    label: "C: V",
    claim: "In C major, the G-major harmony is the dominant.",
    dependsOn: ["key-C-on", "chord-G-7"],
    rivals: ["numeral-I-7"],
    sharesSpanWith: "chord-G-7",
  },
  {
    id: "numeral-I-7",
    layer: "Function",
    label: "G: I",
    claim: "In G major, the G-major harmony is the tonic.",
    dependsOn: ["key-G", "chord-G-7"],
    sharesSpanWith: "chord-G-7",
  },
  {
    id: "numeral-I-7b",
    layer: "Function",
    label: "C: I",
    claim: "In C major, a C-major chord on beat 2 of measure 7 is the tonic.",
    dependsOn: ["key-C-on", "chord-C-7"],
    rivals: ["numeral-IV-7"],
    sharesSpanWith: "chord-C-7",
  },
  {
    id: "numeral-IV-7",
    layer: "Function",
    label: "G: IV",
    claim:
      "In G major, a C-major chord on beat 2 of measure 7 is the subdominant, which prepares the dominant.",
    dependsOn: ["key-G", "chord-C-7"],
    rivals: ["numeral-ii6-7"],
    sharesSpanWith: "chord-C-7",
  },
  {
    id: "numeral-ii6-7",
    layer: "Function",
    label: "G: ii⁶",
    claim:
      "In G major, an A-minor chord with C in the bass is ii⁶, the most common chord to prepare the dominant.",
    dependsOn: ["key-G", "chord-Am-7"],
    sharesSpanWith: "chord-Am-7",
  },
  {
    id: "numeral-vi6-7",
    layer: "Function",
    label: "C: vi⁶",
    claim: "In C major, an A-minor chord with C in the bass is vi⁶.",
    dependsOn: ["key-C-on", "chord-Am-7"],
    rivals: ["numeral-ii6-7"],
    sharesSpanWith: "chord-Am-7",
  },
  {
    id: "numeral-I64-7",
    layer: "Function",
    label: "G: I⁶₄",
    claim:
      "In G major, the G-major chord over D on beat 3 of measure 7 is the tonic in second inversion, a chord in its own right before the dominant.",
    dependsOn: ["key-G", "chord-G-over-D-7"],
    sharesSpanWith: "chord-G-over-D-7",
  },
  {
    id: "numeral-V-7b",
    layer: "Function",
    label: "G: V",
    claim:
      "In G major, the D-major harmony on beat 4 of measure 7 is the dominant, arriving only on that beat.",
    dependsOn: ["key-G", "chord-D-7"],
    sharesSpanWith: "chord-D-7",
  },
  {
    id: "numeral-V64-7",
    layer: "Function",
    label: "G: V⁶₄–⁵₃",
    claim:
      "In G major, beats 3 and 4 of measure 7 are one dominant. The notes over the D on beat 3 delay the dominant's own notes, which arrive on beat 4. This is called a cadential six-four.",
    dependsOn: ["key-G", "chord-D-7"],
    rivals: ["numeral-I64-7", "numeral-V-7b"],
  },
  {
    id: "numeral-VofV-7",
    layer: "Function",
    label: "C: V/V",
    claim: "In C major, the D-major harmony is the dominant of the dominant.",
    dependsOn: ["key-C-on", "chord-D-7"],
    sharesSpanWith: "chord-D-7",
  },
  {
    id: "numeral-V-8",
    layer: "Function",
    label: "C: V",
    claim: "In C major, the closing G-major harmony is the dominant.",
    dependsOn: ["key-C-on", "chord-G-8"],
    rivals: ["numeral-I-8"],
    sharesSpanWith: "chord-G-8",
  },
  {
    id: "numeral-I-8",
    layer: "Function",
    label: "G: I",
    claim: "In G major, the closing G-major harmony is the tonic.",
    dependsOn: ["key-G", "chord-G-8"],
    sharesSpanWith: "chord-G-8",
  },
];

const cadencesAndPhrases: readonly Hypothesis[] = [
  {
    id: "cadence-half-4",
    layer: "Cadence",
    label: "Half cadence",
    claim:
      "The music pauses on the dominant in measure 4: a half cadence in C major.",
    dependsOn: ["numeral-V-4"],
  },
  {
    id: "cadence-authentic-8",
    layer: "Cadence",
    label: "Perfect authentic cadence in G",
    claim:
      "Measure 8 arrives on the tonic of G major from its dominant, with G in the melody and the bass: a perfect authentic cadence.",
    dependsOn: ["key-G", "numeral-I-8"],
  },
  {
    id: "cadence-half-8",
    layer: "Cadence",
    label: "Half cadence in C",
    claim:
      "Measure 8 pauses on the dominant of C major, as measure 4 did, this time approached through its own dominant.",
    dependsOn: ["key-C-on", "numeral-VofV-7", "numeral-V-8"],
    rivals: ["cadence-authentic-8"],
  },
  {
    id: "phrase-1",
    layer: "Phrase",
    label: "Phrase",
    claim: "Measures 1 to 4 form a phrase.",
    dependsOn: ["cadence-half-4"],
  },
  {
    id: "phrase-2",
    layer: "Phrase",
    label: "Phrase",
    claim: "A second phrase begins in measure 5.",
  },
  {
    id: "period",
    layer: "Phrase",
    label: "Parallel period",
    claim:
      "The two phrases form a parallel period: they begin alike, the first ends on a half cadence, and the second closes with a stronger one.",
    dependsOn: ["phrase-1", "phrase-2"],
  },
];

const noteRoles: readonly Hypothesis[] = [
  {
    id: "passing-F-3",
    layer: "Melody",
    label: "P",
    claim:
      "The F is an accented passing tone: it falls on the beat, between the G before it and the E after it.",
    dependsOn: ["chord-C-1"],
    rivals: ["chord-F-3"],
  },
  {
    id: "passing-D-3",
    layer: "Melody",
    label: "P",
    claim:
      "The D is a passing tone between E and C. It falls on beat 2, so it is an accented one.",
    dependsOn: ["chord-C-1"],
  },
  {
    id: "neighbor-B-3",
    layer: "Melody",
    label: "N",
    claim:
      "The B is an accented neighbor tone: it falls on the beat, a half step below the C on either side of it.",
    dependsOn: ["chord-C-1"],
  },
  {
    id: "neighbor-B-3b",
    layer: "Melody",
    label: "N",
    claim: "The second B is an accented neighbor tone of C, like the first.",
    dependsOn: ["chord-C-1"],
  },
  {
    id: "passing-C-4",
    layer: "Melody",
    label: "P",
    claim: "The C is a passing tone between D and B.",
    dependsOn: ["chord-G-4"],
  },
  {
    id: "passing-A-4",
    layer: "Melody",
    label: "P",
    claim: "The A is a passing tone between B and G.",
    dependsOn: ["chord-G-4"],
  },
  {
    id: "passing-bass-4",
    layer: "Melody",
    label: "P",
    claim:
      "The F and E in the left hand are passing tones, in a run that leads from G back down to C. The E falls on a beat, so it is an accented one.",
    dependsOn: ["chord-G-4"],
  },
  {
    id: "cadential-64-7",
    layer: "Melody",
    label: "Cad. ⁶₄",
    claim:
      "On beat 3 of measure 7 the right hand plays B and G over the D in the bass. They are not a chord of their own: they step down to A and F♯ and become the D-major chord.",
    dependsOn: ["numeral-V64-7"],
  },
  {
    id: "passing-A-8",
    layer: "Melody",
    label: "P",
    claim: "The A is a passing tone between G and B.",
    dependsOn: ["chord-G-8"],
  },
  {
    id: "passing-C-8",
    layer: "Melody",
    label: "P",
    claim: "The C is a passing tone between B and D.",
    dependsOn: ["chord-G-8"],
  },
  {
    id: "passing-E-8",
    layer: "Melody",
    label: "P",
    claim:
      "The E and F♯ are passing tones between D and the G above. The F♯ falls on a beat, so it is an accented one.",
    dependsOn: ["chord-G-8"],
  },
];

export const hypotheses: readonly Hypothesis[] = [
  ...noteRoles,
  ...harmonies,
  ...functions,
  ...keys,
  ...cadencesAndPhrases,
];
