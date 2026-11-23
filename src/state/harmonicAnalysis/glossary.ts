/**
 * Plain explanations of the music-theory terms the analysis uses, for a reader who is still learning them,
 * and a way to find those terms in the analysis's own sentences.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";

export type Term =
  | "ChordTone"
  | "PassingTone"
  | "NeighborTone"
  | "HalfStep"
  | "Downbeat"
  | "MetricAccent"
  | "Resolution"
  | "Harmony"
  | "Voice"
  | "Bass"
  | "Triad"
  | "Root"
  | "SeventhChord"
  | "SecondInversion"
  | "RomanNumeral"
  | "Tonic"
  | "Dominant"
  | "Subdominant"
  | "LeadingTone"
  | "SecondaryLeadingToneChord"
  | "DominantOfTheDominant"
  | "CadentialSixFour"
  | "Key"
  | "KeySignature"
  | "HomeKey"
  | "DominantKey"
  | "RelativeKey"
  | "ParallelKey"
  | "CloselyRelatedKeys"
  | "Cadence"
  | "HalfCadence"
  | "PerfectAuthenticCadence"
  | "Phrase"
  | "GroupOfPhrases"
  | "Codetta"
  | "ParallelPeriod"
  | "Expectation"
  | "Tension"
  | "ExpertReading";

export type Entry = Readonly<{
  term: Term;
  name: string;
  explanation: string;
  /** The wordings by which the term is found in a sentence, in lower case. A term with none is never marked in a sentence. */
  phrases: readonly string[];
}>;

/** A stretch of a sentence, and the term it names when it names one. */
export type Piece = Readonly<{ text: string; term?: Term }>;

export const entries: readonly Entry[] = [
  {
    term: "ChordTone",
    name: "Chord tone",
    explanation:
      "A note that belongs to the chord of the moment. The notes that do not belong decorate the chord tones, and the bars under the score name each by its kind: P for a passing tone, N for a neighbor tone, IN for an incomplete neighbor tone, App for an appoggiatura, ET for an escape tone, Ant for an anticipation, Sus for a suspension, Ret for a retardation, and Ped for a pedal point. NG marks a neighbor group: the notes just above and just below a chord tone, one after the other.",
    phrases: ["chord tone", "chord tones"],
  },
  {
    term: "PassingTone",
    name: "Passing tone",
    explanation:
      "A note that fills the gap between two chord tones, reached by step and left by step in the same direction. Two in a row can fill a wider gap, and neither belongs to the chord. Most passing tones fall between the beats, and one that falls on a beat is called accented.",
    phrases: ["passing tone", "passing tones"],
  },
  {
    term: "NeighborTone",
    name: "Neighbor tone",
    explanation:
      "A note one step above or below a chord tone, which leaves that chord tone and goes straight back to it. It does not belong to the chord. One that falls on a beat is called accented.",
    phrases: ["neighbor tone", "neighbor tones"],
  },
  {
    term: "HalfStep",
    name: "Half step",
    explanation:
      "The smallest distance between two notes on the piano: from one key to the very next one, black or white. B to C is a half step, and so is F to F♯.",
    phrases: ["half step", "half steps"],
  },
  {
    term: "Downbeat",
    name: "Downbeat",
    explanation: "The first beat of a measure, which is felt as the strongest.",
    phrases: ["downbeat", "downbeats"],
  },
  {
    term: "MetricAccent",
    name: "Metric accent",
    explanation:
      "The weight a note gets from where it falls in the measure. With four beats in a measure, the first beat is the strongest and the third is the next strongest.",
    phrases: ["metric accent"],
  },
  {
    term: "Resolution",
    name: "Resolving",
    explanation:
      "An unsettled note or chord resolves when it moves to the settled one it was leaning toward, usually by step.",
    phrases: ["resolve", "resolves", "resolved"],
  },
  {
    term: "Harmony",
    name: "Harmony",
    explanation:
      "The chord that a stretch of music is built on. Its notes may sound together or one after another, and other notes may decorate them.",
    phrases: ["harmony", "harmonies"],
  },
  {
    term: "Triad",
    name: "Triad",
    explanation:
      "A chord of three notes: a root, the note a third above it, and the note a fifth above it. C, E, and G make the C-major triad.",
    phrases: ["triad", "triads"],
  },
  {
    term: "Voice",
    name: "Voice",
    explanation:
      "One line of the music, such as the melody or the bass, followed from note to note. On the piano one hand often plays more than one voice, and a voice can rest while the others go on.",
    phrases: ["voice", "voices"],
  },
  {
    term: "Bass",
    name: "Bass",
    explanation:
      "The lowest part of the music, whose note decides how a chord is named. In piano music the left hand often plays a low note and then rests, or plays higher notes that only fill in the chord. The low note is still heard as the bass until a lower one takes over.",
    phrases: ["bass"],
  },
  {
    term: "Root",
    name: "Root",
    explanation:
      "The note a chord is built up from and named after. C is the root of a C-major chord, whichever of the chord's notes is played lowest.",
    phrases: ["root", "roots"],
  },
  {
    term: "SeventhChord",
    name: "Seventh chord",
    explanation:
      "A chord of four notes: a triad with one more note on top, a seventh above the root. It sounds less settled than a triad and tends to move on to another chord.",
    phrases: ["seventh chord", "seventh chords"],
  },
  {
    term: "SecondInversion",
    name: "Second inversion",
    explanation:
      "A chord played with its fifth as the lowest note, such as a G-major chord (G, B, D) with D in the bass. A triad in second inversion is also called a six-four chord, after the sixth and the fourth that its other notes make with the bass.",
    phrases: ["second inversion", "six-four"],
  },
  {
    term: "RomanNumeral",
    name: "Roman numeral",
    explanation:
      "A name for a chord by its place in the key: I is the chord on the first note of the key's scale and V the chord on the fifth, with capitals for major chords, small numerals for minor ones, and ° or ø after a small numeral for diminished or half-diminished ones. Small figures count up from the lowest note (⁷ marks a seventh chord, ⁶ a chord with its third lowest, ⁶₄ one with its fifth lowest), and a slash reads “of”, so V/V is the V of V. In the Numerals row, a chord can have a second bar, such as Cad⁶₄ for a cadential six-four: another way of hearing the same chord, with the likelier one on top.",
    phrases: ["roman numeral", "roman numerals", "ii⁶", "vi⁶"],
  },
  {
    term: "Tonic",
    name: "Tonic",
    explanation:
      "The home note of a key, and the chord built on it, written I. In C major the tonic is C and the tonic chord is C major. Music sounds at rest there.",
    phrases: ["tonic"],
  },
  {
    term: "Dominant",
    name: "Dominant",
    explanation:
      "The fifth note of a key's scale, and the chord built on it, written V. In C major the dominant is G and the dominant chord is G major. It pulls strongly toward the tonic.",
    phrases: ["dominant"],
  },
  {
    term: "Subdominant",
    name: "Subdominant",
    explanation:
      "The fourth note of a key's scale, and the chord built on it, written IV. In G major the subdominant is C. It often leads to the dominant.",
    phrases: ["subdominant"],
  },
  {
    term: "LeadingTone",
    name: "Leading tone",
    explanation:
      "The note a half step below the tonic, which it pulls up toward. It is the seventh note of a major scale, and in a minor key the seventh note has to be raised a half step to become one. In G major the leading tone is F♯.",
    phrases: ["leading tone", "leading-tone"],
  },
  {
    term: "SecondaryLeadingToneChord",
    name: "Secondary leading-tone chord",
    explanation:
      "A diminished chord borrowed for a moment from another key to lead into a chord other than the tonic. It is built on the note a half step below that chord's root, and makes that chord sound briefly like a tonic. It is written with a slash: vii°/V, or viiø⁷/V with a seventh, is the leading-tone chord of V.",
    phrases: ["secondary leading-tone chord"],
  },
  {
    term: "DominantOfTheDominant",
    name: "Dominant of the dominant",
    explanation:
      "The chord that leads to the dominant the way the dominant leads to the tonic, written V/V. Its root is a fifth above the dominant's, and it borrows a note from the dominant's own key. In C major it is D major, with F♯.",
    phrases: ["dominant of the dominant", "dominant of its dominant"],
  },
  {
    term: "CadentialSixFour",
    name: "Cadential six-four",
    explanation:
      "A figure that decorates the dominant chord at a cadence. Over the dominant's note in the bass, the notes of the tonic chord sound first, on a strong beat, and then step down to the notes of the dominant chord. It is named for the sixth and the fourth those first notes make with the bass.",
    phrases: ["cadential six-four"],
  },
  {
    term: "Key",
    name: "Key",
    explanation:
      "The home note that a stretch of music centers on, together with the major or minor scale built on that note. Music in C major draws most of its notes from the C-major scale and comes to rest on C.",
    phrases: [],
  },
  {
    term: "KeySignature",
    name: "Key signature",
    explanation:
      "The sharps or flats written at the start of each line of music, which apply to every note of that name that follows, in any octave. Each key signature belongs to one major key and one minor key: C major and A minor share the one with no sharps or flats.",
    phrases: ["key signature"],
  },
  {
    term: "HomeKey",
    name: "Home key",
    explanation:
      "The key a piece begins in, and usually ends in, against which every other key in it is measured. Here it is the key the music is first heard in, as the way of hearing that the screen follows hears it, so it can change when later music changes how the opening is heard.",
    phrases: ["home key"],
  },
  {
    term: "DominantKey",
    name: "Dominant key",
    explanation:
      "The key built on the dominant, the fifth note of the home key's scale: G major in a piece in C major, or E minor in a piece in A minor. A piece in a major key most often changes key to it first. The subdominant key is the one built on the fourth note, such as F major in C major.",
    phrases: ["dominant key", "subdominant key"],
  },
  {
    term: "RelativeKey",
    name: "Relative keys",
    explanation:
      "A major key and a minor key that share a key signature, such as C major and A minor. The minor key's tonic is the sixth note of the major key's scale.",
    phrases: [
      "relative minor",
      "relative major",
      "relative key",
      "relative keys",
    ],
  },
  {
    term: "ParallelKey",
    name: "Parallel keys",
    explanation:
      "A major key and a minor key with the same tonic, such as C major and C minor. Moving from one to the other changes the mode, major or minor, and keeps the same home note.",
    phrases: [
      "parallel minor",
      "parallel major",
      "parallel key",
      "parallel keys",
      "change of mode",
    ],
  },
  {
    term: "CloselyRelatedKeys",
    name: "Closely related keys",
    explanation:
      "Two keys whose key signatures differ by at most one sharp or flat: the keys closely related to C major are G major, F major, A minor, E minor, and D minor. Any other two keys are distantly related. Music most often changes key to a closely related one.",
    phrases: ["closely related", "distantly related"],
  },
  {
    term: "Cadence",
    name: "Cadence",
    explanation:
      "The close of a phrase: the chords that bring the music to a resting point, much as punctuation closes a sentence.",
    phrases: ["cadence", "cadences"],
  },
  {
    term: "HalfCadence",
    name: "Half cadence",
    explanation:
      "A cadence that comes to rest on the dominant chord. The music pauses but sounds unfinished, like a comma, and is expected to go on.",
    phrases: ["half cadence", "half cadences"],
  },
  {
    term: "PerfectAuthenticCadence",
    name: "Perfect authentic cadence",
    explanation:
      "The most final cadence, like the end of a sentence. The dominant chord moves to the tonic chord, each with its root in the bass, and the melody ends on the tonic note.",
    phrases: ["perfect authentic cadence", "perfect authentic cadences"],
  },
  {
    term: "Phrase",
    name: "Phrase",
    explanation:
      "A musical thought that ends with a cadence, much as a sentence ends with punctuation. Phrases are often four measures long.",
    phrases: ["phrase", "phrases"],
  },
  {
    term: "GroupOfPhrases",
    name: "Group of phrases",
    explanation:
      "One or more phrases heard together as a larger unit, which a strong cadence closes: a perfect authentic cadence, an imperfect authentic cadence with both chords in root position, or a half cadence. A group may be a whole theme, or a part of one such as the first phrase of a period. After the cadence, the music may hold on to the chord it reached for a while before something new begins: a closing section holds on to the tonic after a perfect authentic cadence, and a standing on the dominant holds on to the dominant after a half cadence.",
    phrases: ["group of phrases", "groups of phrases"],
  },
  {
    term: "Codetta",
    name: "Codetta",
    explanation:
      "A short idea after a perfect authentic cadence that holds on to the tonic the cadence reached, rather than leading somewhere new. It may be as short as a single chord or as long as a four-measure phrase, and it often ends with a small cadence of its own.",
    phrases: ["codetta", "codettas"],
  },
  {
    term: "Expectation",
    name: "Next note",
    explanation:
      "Some notes lead the ear to expect a particular next note, as the leading tone tends to rise to the tonic and the seventh of a chord tends to fall by step. Each bar in this row runs from such a note to the note that answers it: it ends solid where the music met it, struck through where the music went another way, and dashed past the cursor while it still waits. What a chord, a phrase, or a key leads the ear to expect is drawn on its own row instead, as a dashed bar just past the cursor while it waits and a small mark where the answer came.",
    phrases: [],
  },
  {
    term: "Tension",
    name: "Tension",
    explanation:
      "How far a moment lies from rest, as the music is heard: each column adds up how far the key is from the home key, how far the chord is from the tonic chord of its key, and how the notes sit in the chord: a note outside it, its seventh, or a top note or bass on its third or fifth rather than its root. The distances are counted as Lerdahl and Krumhansl count them, so that a dominant chord is 5 away from its tonic and the key a fifth higher is 7 away from home. The heights are only a guide; choose a column to see what each part counts.",
    phrases: ["tension"],
  },
  {
    term: "ExpertReading",
    name: "An expert's reading",
    explanation:
      "An expert's Roman-numeral analysis of the passage, from a published collection of analyses, shown to compare with the app's readings. Unlike the other rows, it shows the whole passage from the start, since the expert wrote it knowing all of the music rather than hearing it note by note. Each bar gives the expert's own figure, such as V6 or Cad64, in the key of the row beneath.",
    phrases: [],
  },
  {
    term: "ParallelPeriod",
    name: "Parallel period",
    explanation:
      "A period is a pair of phrases in which the first ends with a weaker cadence and the second answers it with a stronger one. The period is parallel when both phrases begin with the same or nearly the same music.",
    phrases: ["parallel period", "period"],
  },
];

export function entryOf(term: Term): Entry {
  const found = entries.find((entry) => entry.term === term);
  if (found === undefined) throw new Error(`No glossary entry for ${term}`);
  return found;
}

/** The term that says what a row of the analysis is about. */
export function layerTerm(layer: Layer): Term {
  switch (layer) {
    case "Melody":
      return "ChordTone";
    case "Voice":
      return "Voice";
    case "Harmony":
      return "Harmony";
    case "Function":
      return "RomanNumeral";
    case "Key":
      return "Key";
    case "Cadence":
      return "Cadence";
    case "Group":
      return "GroupOfPhrases";
    case "Phrase":
      return "Phrase";
  }
}

/** Splits a sentence into the terms it uses and the text between them, in order. */
export function piecesOf(text: string): readonly Piece[] {
  const pieces: Piece[] = [];
  let plainFrom = 0;
  for (const match of text.matchAll(anyPhrase)) {
    const term = termsByPhrase.get(match[0].toLowerCase());
    const end = match.index + match[0].length;
    if (term === undefined || !standsAlone(text, match.index, end)) continue;
    if (match.index > plainFrom)
      pieces.push({ text: text.slice(plainFrom, match.index) });
    pieces.push({ text: match[0], term });
    plainFrom = end;
  }
  if (plainFrom < text.length) pieces.push({ text: text.slice(plainFrom) });
  return pieces;
}

const termsByPhrase: ReadonlyMap<string, Term> = new Map(
  entries.flatMap((entry) =>
    entry.phrases.map((phrase) => [phrase, entry.term] as const),
  ),
);

/** Every phrase, the longest first, so that "half cadence" is found before "cadence". */
const anyPhrase = new RegExp(
  [...termsByPhrase.keys()]
    .sort((a, b) => b.length - a.length)
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "giu",
);

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/** Whether the stretch of text is not part of a longer word. */
function standsAlone(text: string, start: number, end: number): boolean {
  return (
    !LETTER_OR_DIGIT.test(text[start - 1] ?? "") &&
    !LETTER_OR_DIGIT.test(text[end] ?? "")
  );
}
