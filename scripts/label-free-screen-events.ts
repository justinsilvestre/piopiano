/**
 * Reads what the analysis screen draws at every event of a passage, headlessly, as the lists `label-free-screen.ts` counts:
 * the bars of the Numerals row, the bass of the Voices row beside the bass the followed numeral implies,
 * and the key of the Keys row beside the key the followed numeral names.
 * "Followed" is the interpretation the page follows with nothing chosen (see `interpretationFollowed`): its numerals are the ones
 * whose ids it holds, the Voices row's bass is the one it draws, and the Keys row's key is on the best path of its layer after the event.
 */
import { type Analysis, rankingsAt } from "#state/harmonicAnalysis/analysis.ts";
import { analysisOfRecord } from "#state/harmonicAnalysis/analysisOfRecord.ts";
import { AnalysisRecord } from "#state/harmonicAnalysis/analysisRecord.ts";
import { DeltaFinder } from "#state/harmonicAnalysis/engine/analysisDeltas.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  covers,
  type Hypothesis,
  isChordReading,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { hasStopped } from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { bassesDrawnAt } from "#state/page/harmonicAnalysisBassDrawn.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import { lanes } from "#state/page/harmonicAnalysisTimeline.ts";
import type { BassPair, DrawnBar, KeyPair } from "./label-free-screen.ts";

/** What the screen draws at each event, in order. */
export type ScreenEvents = Readonly<{
  bars: readonly (readonly DrawnBar[])[];
  basses: readonly BassPair[];
  keys: readonly KeyPair[];
}>;

/** What the screen draws at every event of the passage, given the engine's snapshots after each event; the screen draws no step for the end of the passage. */
export function screenEventsOf(
  observations: Observations,
  snapshots: readonly Snapshot[],
): ScreenEvents {
  const stepped = snapshots.filter((each) => !hasStopped(each.heard));
  const analysis = pageAnalysisOf(observations, stepped);
  const events = stepped.map((snapshot, event) => ({
    snapshot,
    event,
    bars: barsOf(analysis, event),
    ...followedAt(analysis, snapshot, event),
  }));
  const pitchClassOfNote = new Map(
    observations.notes.map((note) => [note.id, note.pitchClass]),
  );
  return {
    bars: events.map((each) => each.bars),
    basses: events.map((each) => bassPairOf(each, pitchClassOfNote)),
    keys: events.map(keyPairOf),
  };
}

/** The analysis the page works from for the passage, worked out from the snapshots the engine gave. */
function pageAnalysisOf(
  observations: Observations,
  snapshots: readonly Snapshot[],
): Analysis {
  const record = new AnalysisRecord(observations);
  const deltas = new DeltaFinder(observations);
  for (const snapshot of snapshots) record.append(deltas.deltaAfter(snapshot));
  return analysisOfRecord(
    { title: "", composer: "", excerpt: "", musicXml: "" },
    record,
  );
}

const SEVERAL_CHORDS = /^(progression|sequence):/;

/** The bars of the Numerals row after the event, with nothing chosen. */
function barsOf(analysis: Analysis, event: number): readonly DrawnBar[] {
  const lane = lanes(analysis, event, undefined, new Map()).find(
    (each) => each.layer === "Function",
  );
  return (lane?.bars ?? []).map(({ belief, row }) => ({
    id: belief.hypothesis.id,
    row,
    isOfSeveralChords: SEVERAL_CHORDS.test(belief.hypothesis.id),
  }));
}

type Followed = Readonly<{
  /** The note the Voices row draws as the bass at the event. */
  bassNoteId: number | undefined;
  key: Hypothesis | undefined;
  numeral: NumeralHypothesis | undefined;
  isTonicizing: boolean;
}>;

/**
 * What the screen follows at the event: the bass the Voices row draws there (see `bassesDrawnAt`), the key on the best path,
 * and the latest numeral of the followed interpretation there.
 */
function followedAt(
  analysis: Analysis,
  snapshot: Snapshot,
  event: number,
): Followed {
  const rankings = rankingsAt(analysis, event);
  const onPath = (layer: "Key") =>
    snapshot.hypotheses.get(
      rankings?.[layer]?.best.find(
        (segment) => segment.from <= event && event < segment.to,
      )?.id ?? "",
    );
  const members = [
    ...(interpretationFollowed(analysis, event, undefined)?.memberIds ?? []),
  ].flatMap((id) => {
    const found = snapshot.hypotheses.get(id);
    return found !== undefined && covers(found, event) ? [found] : [];
  });
  const numerals = members.flatMap((each) =>
    each.kind === "Numeral" ? [each] : [],
  );
  return {
    bassNoteId: bassesDrawnAt(analysis, event).find(
      (each) => each.from <= event && event < each.to,
    )?.noteId,
    key: onPath("Key"),
    numeral: numerals.sort((one, other) => other.start - one.start)[0],
    isTonicizing: members.some((each) => each.kind === "Tonicization"),
  };
}

function bassPairOf(
  { snapshot, bassNoteId, numeral }: Followed & { snapshot: Snapshot },
  pitchClassOfNote: ReadonlyMap<number, number>,
): BassPair {
  const chord = snapshot.hypotheses.get(numeral?.chordId ?? "");
  return {
    voice:
      bassNoteId === undefined ? undefined : pitchClassOfNote.get(bassNoteId),
    numeral:
      chord !== undefined && isChordReading(chord) && numeral !== undefined
        ? pitchClassesOf(chord.chord)[numeral.bassMember]
        : undefined,
  };
}

function keyPairOf({ key, numeral, isTonicizing }: Followed): KeyPair {
  return {
    followed: key?.kind === "Key" ? keyNameOf(key.key) : undefined,
    numeral: numeral === undefined ? undefined : keyNameOf(numeral.key),
    isExcused: numeral?.numeral.kind === "Applied" || isTonicizing,
  };
}

function keyNameOf({ tonic, mode }: Key): string {
  return `${pitchClassOf(tonic)} ${mode}`;
}
