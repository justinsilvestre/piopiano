/**
 * Hypotheses: instances of catalog patterns at places in the music, such as "a C-major triad from measure 1" or "the D in measure 3 is a passing tone".
 * A hypothesis keeps its id from the event it opens at, so that its history can be followed.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type { Pending } from "#state/harmonicAnalysis/engine/layers/embellishments/decoration.ts";
import type { CadenceKind } from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { ChordRole } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { Role } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import type { HarmonicFunction } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import type { Shape } from "#state/harmonicAnalysis/patterns/progression.ts";

/**
 * `Open` while new notes can still bear on the hypothesis. `Ended` once its span has an end: it stays as a statement about the music before that end.
 * `Closed` once its pattern's definition can no longer be met.
 * `Unlikely` while rival hypotheses account for the music heard so far much better, or what it rests on is unlikely. Nothing is built on it,
 * and it stays as it was last weighed until one of its pattern's conditions for reevaluation is met (see `reevaluation.ts`).
 */
export type Status = "Open" | "Ended" | "Closed" | "Unlikely";

/**
 * One reason for a hypothesis's latest change: a condition of its pattern's definition, and whether the notes or the hypotheses named meet it,
 * or a finding, a sentence true of the passage about the hypothesis's rivals, about what it rests on, or about why its span ends.
 */
export type Reason = Readonly<{
  /** The condition as the analysis checks it, or the finding as a full sentence. */
  condition: string;
  /** For a condition, whether it is met. For a finding, whether it speaks for the hypothesis. */
  isMet: boolean;
  /** Whether the reason is a finding rather than a condition of the pattern's definition. */
  isFinding?: boolean;
  /** Whether the condition, not met so far, may still turn out to be met: what would meet it has not been heard, or the analysis cannot tell yet. */
  isPending?: boolean;
  noteIds: readonly number[];
  /** The hypothesis through which the condition bears on this one, when it is not found in the notes directly. */
  via?: string;
}>;

type Base = Readonly<{
  id: string;
  layer: Layer;
  label: string;
  claim: string;
  pattern: Pattern;
  /** The event the span begins at, and the event the next span begins at, if the span has ended. */
  start: number;
  end: number | undefined;
  status: Status;
  /** The share of the pattern's defining conditions that the notes heard so far meet, from 0 to 1. */
  fit: number;
  /** The ids of the hypotheses this one takes for granted. */
  restsOn: readonly string[];
  /** The conditions behind the hypothesis's latest change. */
  reasons: readonly Reason[];
}>;

export type ChordHypothesis = Base &
  Readonly<{
    kind: "Chord";
    chord: Chord;
    /**
     * The bass under the chord as the likeliest path through it hears it, from where the chord begins and from each event where the bass changes.
     * It is read off the joint path of chords and the bass, so it gives the chord's inversion at each place without being part of the chord.
     */
    basses: readonly BassUnder[];
    /** The members heard: the notes the chord was opened from and the notes in its span, by id. */
    memberIds: readonly number[];
    /** The notes outside the chord that wait for the next note in their line to show whether they decorate it. */
    pending: readonly Pending[];
    /**
     * For each usual way of hearing a chord that its opening went against, the member whose hearing would set that right, from 0 for the root.
     * Each costs the chord in the ranking until that member is heard (see `openingDoubts.ts`).
     */
    doubts: readonly number[];
    /** For a chord heard from an earlier event than it was opened at, over a stretch where no other chord was heard, the event it was opened at. */
    openedAt?: number;
    /** For a chord offered behind another (see `chordsBehind.ts`), the chords it is offered behind and the rules that offer it. */
    behind?: Behind;
  }>;

/**
 * Why a chord is offered behind others: every rule that offers it from its start, each with the chord it was offered behind.
 * The chord ranks behind the leader of the reason that stands best, named first by `leaderId` and `rule`.
 * It rests on its leaders but needs none of them, since it stands on its own once offered (see `chordsBehind.ts`).
 */
export type Behind = Readonly<{
  leaderId: string;
  rule: string;
  reasons: readonly BehindReason[];
}>;

/** A rule that offers a chord behind a leader, by name, the leader by id, and the condition the rule found met. */
export type BehindReason = Readonly<{
  leaderId: string;
  rule: string;
  offeredOn: Reason;
}>;

/** The names of the rules that offer the chord behind others, none where it is not offered behind another. */
export function rulesOfferingBehind(hypothesis: Hypothesis): readonly string[] {
  if (hypothesis.kind !== "Chord") return [];
  return hypothesis.behind?.reasons.map((each) => each.rule) ?? [];
}

/**
 * Whether the hypothesis is a chord offered behind another: one that what reads the chords heard sees as any other chord,
 * but that no rule of the chord layer weighs, so that it never changes which chord is preferred.
 */
export function isOfferedBehind(hypothesis: Hypothesis): boolean {
  return hypothesis.kind === "Chord" && hypothesis.behind !== undefined;
}

/** Whether the hypothesis is a chord offered behind another, or rests, directly or through what it rests on, on one. */
export function restsOnChordBehind(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): boolean {
  if (isOfferedBehind(hypothesis)) return true;
  if (hypothesis.kind === "Chord" || hypothesis.kind === "Key") return false;
  return hypothesis.restsOn.some((id) => {
    const ground = hypotheses.get(id);
    return ground !== undefined && restsOnChordBehind(hypotheses, ground);
  });
}

/** The bass under a chord from an event on: the note heard as the bass, if one is, and the member of the chord it gives the chord in the bass, from 0 for the root. */
export type BassUnder = Readonly<{
  from: number;
  noteId: number | undefined;
  /** A bass outside the chord, or none, leaves the member before it standing, and gives the root where the chord begins over it. */
  member: number;
  /**
   * The chord's real bass there: the note in the bass, or the bass that gave the chord its member,
   * where the note in the bass lies above it and only fills in the chord as an inner voice (Kostka, Payne & Almén, p. 115).
   */
  realNoteId: number | undefined;
}>;

/**
 * One harmony held across a passage whose chords on the surface embellish it, offered beside those chords as the harmony beneath them.
 * Its span runs from the chord of that harmony to where the harmony returns or the dominant it leads to begins.
 */
export type HeldChordHypothesis = Base &
  Readonly<{
    kind: "HeldChord";
    chord: Chord;
    /** Which member of the chord is lowest where the span begins, from 0 for the root. */
    bassMember: number;
    /** Whether a pre-dominant within the span leads on to the dominant that ends it, so that the held harmony is offered behind the chords it spans. */
    givesWay: boolean;
  }>;

export type EmbellishmentHypothesis = Base &
  Readonly<{
    kind: "Embellishment";
    noteId: number;
    role: Role;
    /** The pitch before the note in its line, or the note's own pitch when it is held over from the chord before. */
    beforeMidi: number;
  }>;

/**
 * A pedal point: one pitch class held or struck again in the bass from the chord on its root, on beneath other chords, which decorate it.
 * Its span is the whole of the pedal, from the chord it begins in. The pedal stands for that chord's harmony beneath the chords above it.
 */
export type PedalHypothesis = Base &
  Readonly<{
    kind: "Pedal";
    /** The chord the pedal begins in and embellishes, whose harmony it stands for. */
    chord: Chord;
    pitchClass: number;
    /** The notes of the pedal, the first struck and each time it is struck again, by id. */
    noteIds: readonly number[];
    /** The key whose tonic or dominant the pedal is. */
    key: Key;
  }>;

export type KeyHypothesis = Base &
  Readonly<{
    kind: "Key";
    key: Key;
    /** The phrase whose cadence confirmed the change of key, once one has. */
    confirmedBy: string | undefined;
  }>;

export type NumeralHypothesis = Base &
  Readonly<{
    kind: "Numeral";
    numeral: Numeral;
    key: Key;
    chordId: string;
    /** Which member of the chord is in the bass over the numeral's span, from 0 for the root: the numeral's inversion. */
    bassMember: number;
    /** The chord's function in the key, where the catalog gives it one. */
    harmonicFunction: HarmonicFunction | undefined;
  }>;

/**
 * A cadence, heard for a beat from where its goal chord arrives.
 * `goalStart` is the event at which the goal chord begins, the goal of the phrase the cadence closes,
 * and `goalEnd` the event at which that chord ends, if it has, which is where the phrase ends.
 */
export type CadenceHypothesis = Base &
  Readonly<{
    kind: "Cadence";
    cadence: CadenceKind;
    key: Key;
    goalStart: number;
    goalEnd: number | undefined;
  }>;

/** A chord that embellishes the harmony around it, such as V⁴₃ passing between I and I⁶. Its span is the embellishing chord's. */
export type EmbellishingChordHypothesis = Base &
  Readonly<{
    kind: "EmbellishingChord";
    role: ChordRole;
    /** The key the embellishing chord is heard in, for those named by their place in a key. */
    key: Key | undefined;
  }>;

/** A succession of chords in one key whose functions follow a progression, such as tonic–dominant–tonic. */
export type ProgressionHypothesis = Base &
  Readonly<{ kind: "Progression"; shape: Shape; key: Key }>;

/** A triad of the key treated for a moment as a tonic, reached from its applied dominant or leading-tone chord. */
export type TonicizationHypothesis = Base &
  Readonly<{ kind: "Tonicization"; key: Key; degree: number }>;

/** A run of chords whose roots move in one of the catalog's sequence patterns. */
export type SequenceHypothesis = Base &
  Readonly<{ kind: "Sequence"; sequenceId: string }>;

/** A change of key confirmed by a cadence, from the event where it happens. */
export type ModulationHypothesis = Base &
  Readonly<{ kind: "Modulation"; from: Key; to: Key; point: number }>;

/** Chords heard one after another that together make a pattern, such as a deceptive progression or a chromatic mediant relationship. */
export type SuccessionHypothesis = Base & Readonly<{ kind: "Succession" }>;

/** A melodic figure made of embellishing tones, such as a neighbor group or a chain of suspensions. */
export type FigureHypothesis = Base & Readonly<{ kind: "Figure" }>;

/** What a phrase and a cadenced group have in common: the cadences that end them and where their goal arrives. */
type Grouping = Readonly<{
  /** The cadence or cadences that end the unit or units, in order. */
  cadenceIds: readonly string[];
  /** The event where the goal of the last cadence begins. */
  goal: number;
  /** How far the best path through the unit fell behind the best path of all when the ranking last set the unit aside. */
  shortfallSetAside?: number;
  /** For a unit beginning on the goal chord of the one before it, the event where that chord ends, which is where a path takes the unit up. */
  enteredAt?: number;
  /** For a postcadential unit, the cadence whose group it follows. */
  follows?: string;
}>;

/** A phrase, or phrases heard together, such as a period, or part of a phrase, such as a sentence's presentation. */
export type PhraseHypothesis = Base & Grouping & Readonly<{ kind: "Phrase" }>;

/**
 * One or more consecutive phrases closed by a structural cadence, the higher of the analysis's two levels of grouping (see `groupingLevels.ts`).
 * It is not Kostka's phrase group (see `phraseGroupHypotheses.ts`), three phrases that belong together by how they begin though their cadences make no period:
 * a cadenced group is defined by the cadence that closes it, whatever its phrases are like, and may hold a single phrase.
 */
export type CadencedGroupHypothesis = Base &
  Grouping &
  Readonly<{ kind: "CadencedGroup" }>;

/** A unit of either level of grouping. */
export type GroupingHypothesis = PhraseHypothesis | CadencedGroupHypothesis;

/** A note heard as the bass, the lowest voice of the texture, from where its span begins until a lower note takes over. */
export type BassHypothesis = Base & Readonly<{ kind: "Bass"; noteId: number }>;

export type Hypothesis =
  | BassHypothesis
  | ChordHypothesis
  | HeldChordHypothesis
  | SuccessionHypothesis
  | FigureHypothesis
  | PhraseHypothesis
  | CadencedGroupHypothesis
  | ModulationHypothesis
  | SequenceHypothesis
  | TonicizationHypothesis
  | ProgressionHypothesis
  | EmbellishingChordHypothesis
  | EmbellishmentHypothesis
  | PedalHypothesis
  | KeyHypothesis
  | NumeralHypothesis
  | CadenceHypothesis;

/**
 * Whether the hypothesis names a chord sounding over its span: a chord on the surface, or a harmony held beneath such chords,
 * by its chords or by a pedal point, which stands for the harmony it embellishes (Kostka, Payne & Almén, p. 210; Burstein & Straus, p. 286).
 */
export function isChordReading(
  hypothesis: Hypothesis,
): hypothesis is ChordHypothesis | HeldChordHypothesis | PedalHypothesis {
  return (
    hypothesis.kind === "Chord" ||
    hypothesis.kind === "HeldChord" ||
    hypothesis.kind === "Pedal"
  );
}

/** Whether the hypothesis takes part in the analysis now: neither closed nor unlikely. */
export function isLive(hypothesis: Hypothesis): boolean {
  return hypothesis.status === "Open" || hypothesis.status === "Ended";
}

/** Whether the hypothesis's span includes the event. */
export function covers(hypothesis: Hypothesis, event: number): boolean {
  return (
    isLive(hypothesis) &&
    hypothesis.start <= event &&
    (hypothesis.end === undefined || event < hypothesis.end)
  );
}

/** The other hypotheses of the same layer whose spans overlap this one's: the ones it competes with. */
export function competitorsOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): readonly Hypothesis[] {
  return [...hypotheses.values()].filter(
    (other) =>
      other.id !== hypothesis.id &&
      other.layer === hypothesis.layer &&
      isLive(other) &&
      overlaps(other, hypothesis),
  );
}

/** Whether the spans of two hypotheses share any music. */
export function overlaps(first: Hypothesis, second: Hypothesis): boolean {
  const endsAfter = (span: Hypothesis, event: number) =>
    span.end === undefined || span.end > event;
  return endsAfter(first, second.start) && endsAfter(second, first.start);
}
