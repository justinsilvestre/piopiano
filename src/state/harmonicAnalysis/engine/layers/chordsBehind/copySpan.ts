/**
 * Where a chord offered behind another holds, and the notes and the bass it holds there, worked out once at each event and set on the chord itself.
 * Its end follows its leader, the chord it is offered behind, while that stands (see `chordsBehind.ts`); its notes and its bass are read from its own span.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassesUnder,
  withBassesUnder,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import type { BassStretch } from "#state/harmonicAnalysis/engine/layers/chords/chordBassRanking.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { endThroughDecorations } from "#state/harmonicAnalysis/engine/layers/chordsBehind/endThroughDecorations.ts";
import { membersWithin } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import {
  bassAt,
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  chordFit,
  chordId,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** A chord the ranking prefers after the leader ends, which the chord offered goes on behind from the event given. */
export type NextLeader = Readonly<{
  hypothesis: ChordHypothesis;
  from: number;
}>;

/** Where a chord offered behind its leader stops holding, and the chords preferred next that it goes on behind. */
export type CopyEnd = Readonly<{
  end: number | undefined;
  next: readonly NextLeader[];
}>;

/**
 * Finds where a chord offered from the start given stops holding, and the chords the ranking prefers after its leader that it goes on behind.
 * It ends at the earlier of its leader's end and its rule's, unless its rule hears its end on its own:
 * then it goes on past its leader's end behind each chord the best path takes next, up to its rule's end,
 * or until the best path takes no chord, or takes a chord on the root of the chord offered.
 * Such a chord names the harmony the chord offered names, as each of these rules holds where it offers none behind a leader on its own root.
 */
export function endFinder(
  heard: Heard,
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
): (
  leader: ChordHypothesis,
  rule: BehindRule,
  chord: Chord,
  start: number,
) => CopyEnd {
  return (leader, rule, chord, start) => {
    const ruleEnd = rule.endOf(heard, leader, chord, start);
    if (
      !rule.endsOnItsOwn ||
      leader.end === undefined ||
      (ruleEnd !== undefined && ruleEnd <= leader.end)
    )
      return { end: earlierEnd(leader.end, ruleEnd), next: [] };
    const next: NextLeader[] = [];
    let event = leader.end;
    while (
      event <= heard.eventIndex &&
      (ruleEnd === undefined || event < ruleEnd)
    ) {
      const segment = segmentsAt(event)[0];
      const hypothesis = hypotheses.get(segment?.id ?? "");
      if (
        segment === undefined ||
        hypothesis?.kind !== "Chord" ||
        !isLive(hypothesis) ||
        pitchClassOf(hypothesis.chord.root) === pitchClassOf(chord.root)
      )
        return { end: event, next };
      next.push({ hypothesis, from: event });
      event = segment.to;
    }
    return { end: ruleEnd, next };
  };
}

/**
 * Finds where a chord offered stops holding on its own once its leader no longer stands: at its rule's end where the rule hears it in the notes alone,
 * and until then, or for any other rule, no later than its leader's end.
 * A leader set aside or closed before it ended has no end the analysis still follows, so there the chord holds only while its own notes go on, through decorations (see `endThroughDecorations.ts`).
 * A chord named by its root, as the harmony a lone line implies, is not among the notes struck, so it keeps its rule's end alone.
 * The chord stops earlier where the best path takes a chord that names the harmony it names.
 */
export function ownEndFinder(
  heard: Heard,
  chordAt: (event: number) => ChordHypothesis | undefined,
): (
  leader: ChordHypothesis | undefined,
  rule: BehindRule,
  companion: ChordHypothesis,
) => number | undefined {
  return (leader, rule, companion) => {
    const { chord, start } = companion;
    const ruleEnd = rule.endOf(heard, leader ?? companion, chord, start);
    const isOwnEnd =
      rule.endsOnItsOwn === true &&
      (ruleEnd !== undefined || rule.namedByItsRoot === true);
    const end = isOwnEnd
      ? ruleEnd
      : earlierEnd(leaderEndOf(heard, leader, companion), ruleEnd);
    const last = Math.min(heard.eventIndex, (end ?? Infinity) - 1);
    for (let event = start; event <= last; event++) {
      const preferred = chordAt(event);
      if (
        preferred !== undefined &&
        namesSameHarmony(rule, preferred.chord, chord)
      )
        return event;
    }
    return end;
  };
}

/** Where the leader's span ends for the chord offered behind it: its end, or where the analysis no longer follows it, where the chord's own notes stop going on from the later of their starts. */
function leaderEndOf(
  heard: Heard,
  leader: ChordHypothesis | undefined,
  companion: ChordHypothesis,
): number | undefined {
  if (leader?.end !== undefined) return leader.end;
  if (leader !== undefined && isLive(leader)) return undefined;
  return endThroughDecorations(
    heard,
    companion.chord,
    Math.max(companion.start, leader?.start ?? companion.start),
  );
}

/** Whether the chord the best path takes names the harmony the chord offered names: the same chord, or for a rule that says so, any chord on its root. */
function namesSameHarmony(
  rule: BehindRule,
  preferred: Chord,
  chord: Chord,
): boolean {
  return rule.namedByItsRoot === true
    ? pitchClassOf(preferred.root) === pitchClassOf(chord.root)
    : chordId(preferred) === chordId(chord);
}

/** The chord offered with its span set on it: its end, the members of its chord heard within the span, how well they fit it, and the bass the best path holds beneath it. */
export function withCopySpan(
  heard: Heard,
  companion: ChordHypothesis,
  {
    end,
    basses,
  }: Readonly<{
    end: number | undefined;
    basses: readonly BassStretch[];
  }>,
): ChordHypothesis {
  const memberIds = membersWithin(heard, companion.chord, {
    start: companion.start,
    end,
  });
  const heardPitchClasses = new Set(
    memberIds.flatMap((id) => noteOf(heard, id)?.pitchClass ?? []),
  );
  return withBassesUnder(
    heard,
    {
      ...companion,
      end,
      memberIds,
      fit: chordFit(companion.chord, heardPitchClasses),
    },
    basses.length === 0 ? [] : bassesUnder(heard, companion.chord, basses),
  );
}

/**
 * The bass the best path holds over a stretch of events, from each event where the note in the bass changes:
 * the bass of the chord the best path takes at each event, or where it takes none, the note in the bass there.
 */
export function bassesOnPath(
  heard: Heard,
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
  { from, to }: Readonly<{ from: number; to: number }>,
): readonly BassStretch[] {
  const stretches: BassStretch[] = [];
  for (let event = from; event < to; event++) {
    const noteId =
      bassOnPathAt(hypotheses, segmentsAt, event) ?? bassAt(heard, event)?.id;
    if (event === from || stretches.at(-1)?.noteId !== noteId)
      stretches.push({ from: event, noteId });
  }
  return stretches;
}

function bassOnPathAt(
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
  event: number,
): number | undefined {
  const segment = segmentsAt(event)[0];
  const chord = hypotheses.get(segment?.id ?? "");
  if (chord?.kind !== "Chord") return undefined;
  return chord.basses.filter((each) => each.from <= event).at(-1)?.noteId;
}

function earlierEnd(
  first: number | undefined,
  second: number | undefined,
): number | undefined {
  if (first === undefined) return second;
  return second === undefined ? first : Math.min(first, second);
}
