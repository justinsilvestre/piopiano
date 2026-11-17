/**
 * What the chords heard say about a key, so that keys and chords are weighed together.
 * A chord that needs an accidental in a key, or has no place in it, counts against the key, as a note outside its scale does.
 * A change of key that no cadence has confirmed counts for less the fewer signs of a modulation have been heard:
 * a pivot chord before it (Burstein & Straus, p. 374), a cadential six-four and its dominant in the new key,
 * and accidentals that set the new key apart used again and again (Kostka, Payne & Almén, p. 299).
 * A key at the start of a passage is the less likely where the passage's first chord is not its tonic,
 * since phrases most often begin with a root-position tonic (Burstein & Straus, p. 122).
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  type ChordHypothesis,
  type EmbellishingChordHypothesis,
  type Hypothesis,
  isLive,
  type KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  changesGoneOnFrom,
  isAwaitingProof,
} from "#state/harmonicAnalysis/engine/keyGoingOn.ts";
import { ofKinds, Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  collectionOf,
  type Key,
  keyId,
} from "#state/harmonicAnalysis/patterns/key.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

/** A chord with a place in the key only through an accidental, as an applied or borrowed chord has, costs the key this much. */
const CHROMATIC_CHORD = 2;

/** A chord with no place in the key at all costs the key this much. */
const FOREIGN_CHORD = 4;

/** The signs of a modulation heard for a key that begins after the start. */
export type KeyCue = "Pivot" | "CadentialSixFour" | "Accidentals";

/** What the chords and notes heard say about each key hypothesis. */
export type KeyEvidence = Readonly<{
  /** What the chords on the best path of chords that begin at the event cost the key, by their place in it. */
  chordCostAt: (key: KeyHypothesis, event: number) => number;
  /** What the chords that begin at the event cost a path that hears no key there: as much as chords with no place in a key. */
  keylessChordCostAt: (event: number) => number;
  /** The signs of a modulation heard for the key. */
  cuesFor: (key: KeyHypothesis) => readonly KeyCue[];
  /**
   * Whether the key begins within a phrase on the best path of phrases, no later than its goal, while every cadence at that goal is in another key.
   * A few chords of a new key in the middle of a phrase are a tonicization rather than a change of key (Burstein & Straus, p. 374).
   */
  beginsWithinPhraseOfAnotherKey: (key: KeyHypothesis) => boolean;
  /** Whether the key begins with the passage while the passage's first chord is another chord than its tonic triad. */
  opensOffTonic: (key: KeyHypothesis) => boolean;
  /** Whether the hypothesis with the given id is of the same key, so that passing from it to this one is no change of key. */
  continues: (previousId: string, key: KeyHypothesis) => boolean;
  /** Whether the key is the old key heard going on after a confirmed change of key, while what follows has yet to show the change lasts (see `keyGoingOn.ts`). */
  isAwaitingProof: (key: KeyHypothesis) => boolean;
}>;

/**
 * The evidence for the keys from the chords on the best path of chords, the hypotheses built so far,
 * and the keys on the best path of keys at the event before, which tell which notes are new to a key that follows them.
 */
export function keyEvidenceOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestChords: readonly Segment[],
  keysBefore: ReadonlySet<string>,
  phrasesBefore: ReadonlySet<string> = new Set(),
  hypothesesBefore: ReadonlyMap<string, Hypothesis> = hypotheses,
): KeyEvidence {
  const opening = [...keysBefore].flatMap((id) => {
    const each = hypotheses.get(id) ?? hypothesesBefore.get(id);
    return each?.kind === "Key" && each.start === 0 ? [keyId(each.key)] : [];
  });
  const homeKey = opening[0];
  const closed = [...phrasesBefore].flatMap((id) => {
    const phrase = hypotheses.get(id);
    if (phrase?.kind !== "Phrase" || phrase.cadenceIds.length === 0) return [];
    const keys = phrase.cadenceIds.flatMap((cadenceId) => {
      const cadence = hypotheses.get(cadenceId);
      return cadence?.kind === "Cadence" && isLive(cadence)
        ? [keyId(cadence.key)]
        : [];
    });
    return keys.length === 0 ? [] : [{ phrase, keys }];
  });
  const chords = bestChords.flatMap((segment) => {
    const chord = hypotheses.get(segment.id);
    return chord?.kind === "Chord" ? [{ chord, segment }] : [];
  });
  const numeralIn = (chord: ChordHypothesis, key: Key) =>
    numeralOf(chord.chord, key, chord.bassMember);
  const costIn = (chord: ChordHypothesis, key: Key) => {
    const numeral = numeralIn(chord, key);
    if (numeral === undefined) return FOREIGN_CHORD;
    return numeral.kind === "Diatonic" ? 0 : CHROMATIC_CHORD;
  };
  const sixFourKeys = new Map<string, number>();
  for (const each of ofKinds(hypotheses, ["EmbellishingChord"]))
    if (each.kind === "EmbellishingChord" && isConfirmedCadentialSixFour(each))
      sixFourKeys.set(
        keyId(each.key),
        Math.max(each.start, sixFourKeys.get(keyId(each.key)) ?? 0),
      );
  // A cadential six-four that has settled still counts, so those of a key are also looked up by its name.
  const latestSixFourIn = (name: string) =>
    Math.max(
      sixFourKeys.get(name) ?? -1,
      ...(hypotheses instanceof Revision
        ? hypotheses
            .settledInKeyNamed("EmbellishingChord", name)
            .filter(isConfirmedCadentialSixFour)
            .map((each) => each.start)
        : []),
    );
  const before = [...keysBefore].flatMap((id) => {
    const key = hypotheses.get(id);
    return key?.kind === "Key" ? [key] : [];
  });
  const hasAccidentalsAgain = (key: KeyHypothesis) => {
    const old = before
      .filter((each) => each.start < key.start)
      .sort((first, second) => second.start - first.start)[0];
    if (old === undefined) return false;
    const oldScale = collectionOf(old.key);
    const scale = collectionOf(key.key);
    const events = heard.events.filter(
      (event) =>
        event.index >= key.start &&
        struckAt(heard, event.index).some(
          (note) =>
            scale.has(note.pitchClass) && !oldScale.has(note.pitchClass),
        ),
    );
    return events.length >= 2;
  };
  return {
    chordCostAt: (key, event) =>
      event < key.start
        ? 0
        : chords
            .filter(({ segment }) => segment.from === event)
            .reduce((sum, { chord }) => sum + costIn(chord, key.key), 0),
    keylessChordCostAt: (event) =>
      chords.filter(({ segment }) => segment.from === event).length *
      FOREIGN_CHORD,
    cuesFor: (key) => {
      const pivot = chords.find(({ segment }) => segment.to === key.start);
      const isPivot =
        pivot !== undefined &&
        numeralIn(pivot.chord, key.key)?.kind === "Diatonic";
      const hasSixFour = latestSixFourIn(keyId(key.key)) >= key.start;
      return [
        ...(isPivot ? (["Pivot"] as const) : []),
        ...(hasSixFour ? (["CadentialSixFour"] as const) : []),
        ...(hasAccidentalsAgain(key) ? (["Accidentals"] as const) : []),
      ];
    },
    beginsWithinPhraseOfAnotherKey: (key) =>
      closed.some(
        ({ phrase, keys }) =>
          phrase.start < key.start &&
          key.start <= phrase.goal &&
          !keys.includes(keyId(key.key)),
      ),
    opensOffTonic: (key) => {
      const first = chords[0];
      if (key.start !== 0 || first === undefined) return false;
      const numeral = numeralIn(first.chord, key.key);
      return !(
        numeral?.kind === "Diatonic" &&
        numeral.degree === 1 &&
        first.chord.chord.quality === key.key.mode
      );
    },
    continues: (previousId, key) => {
      const previous = hypotheses.get(previousId);
      return previous?.kind === "Key" && keyId(previous.key) === keyId(key.key);
    },
    // What the old key awaits is judged on the hypotheses as the event before left them as well,
    // so that a change re-derived within the event does not lapse while it is being worked out.
    // Variant: the key the piece began in, heard going on, is never set aside; other keys are regions within it.
    isAwaitingProof: (key) =>
      (homeKey !== undefined &&
        keyId(key.key) === homeKey &&
        (changesGoneOnFrom(hypotheses, key).length > 0 ||
          changesGoneOnFrom(hypothesesBefore, key).length > 0)) ||
      isAwaitingProof(heard, hypotheses, phrasesBefore, key) ||
      isAwaitingProof(heard, hypothesesBefore, phrasesBefore, key),
  };
}

/** No evidence from chords: what a key costs by its notes alone. */
export const noKeyEvidence: KeyEvidence = {
  chordCostAt: () => 0,
  keylessChordCostAt: () => 0,
  cuesFor: () => [],
  beginsWithinPhraseOfAnotherKey: () => false,
  opensOffTonic: () => false,
  continues: () => false,
  isAwaitingProof: () => false,
};

/** Whether the embellishing chord is a live cadential six-four whose resolution has been heard. */
function isConfirmedCadentialSixFour(
  chord: EmbellishingChordHypothesis,
): chord is EmbellishingChordHypothesis & { key: Key } {
  return (
    chord.role === "Cadential" &&
    chord.key !== undefined &&
    isLive(chord) &&
    chord.restsOn.length > 1
  );
}
