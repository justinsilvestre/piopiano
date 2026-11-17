/**
 * Kostka's ways of modulating that rest on more than the chords at the change of key. A sequential modulation is heard
 * where a sequence runs through the point of modulation; a monophonic one where a single line, with nothing sounding beside it,
 * carries the music from the start of the modulation to the cadence that confirms it. Each lasts as long as the modulation.
 * The pivot chord a modulation turns on is heard over that chord's span.
 */

import type {
  ChordHypothesis,
  Hypothesis,
  ModulationHypothesis,
  SuccessionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  meeting,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  monophonicModulation,
  pivotChord,
  sequentialModulation,
} from "#state/harmonicAnalysis/patterns/key.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const techniqueConditions = {
  pivot: "The chord before the point of modulation is diatonic in both keys.",
  sequential: "A sequence runs through the point of modulation.",
  monophonic:
    "A single line sounds alone from the start of the modulation to its cadence.",
} as const;

export function derivedModulationTechniques(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly SuccessionHypothesis[] {
  const all = ofKinds(hypotheses, [
    "Chord",
    "Modulation",
    "Sequence",
    "Succession",
  ]);
  const modulations = all.flatMap((each) =>
    each.kind === "Modulation" && isLive(each) ? [each] : [],
  );
  const near = anchorsNear(
    modulations,
    changes,
    changedRanges(
      changes,
      hypotheses,
      (each) =>
        each.kind === "Modulation" ||
        each.kind === "Sequence" ||
        each.kind === "Chord",
      heard.eventIndex,
    ),
  );
  const found = new Map<string, SuccessionHypothesis>();
  for (const each of modulations) {
    if (!near.has(each.id)) continue;
    const point = hypotheses.get(each.restsOn.at(-1) ?? "");
    const sequence =
      point === undefined
        ? undefined
        : // The sequence through the point may have settled, so it is looked up by place.
          meeting(hypotheses, ["Sequence"], point.start, point.start).find(
            (one) =>
              one.kind === "Sequence" &&
              isLive(one) &&
              one.start < point.start &&
              (one.end === undefined || one.end > point.start),
          );
    if (sequence !== undefined) {
      const technique = techniqueOf(each, sequentialModulation, [sequence.id]);
      found.set(technique.id, technique);
    }
    const pivot =
      each.restsOn.length === 4
        ? hypotheses.get(each.restsOn[2] ?? "")
        : undefined;
    if (pivot?.kind === "Chord") {
      const technique = pivotOf(each, pivot);
      found.set(technique.id, technique);
    }
    if (isMonophonic(heard, each)) {
      const technique = techniqueOf(each, monophonicModulation, []);
      found.set(technique.id, technique);
    }
  }
  return rebuiltFrom(
    found,
    all.flatMap((each) =>
      each.kind === "Succession" &&
      (each.pattern === sequentialModulation ||
        each.pattern === monophonicModulation ||
        each.pattern === pivotChord)
        ? [each]
        : [],
    ),
    (each) => each.restsOn[0],
    near,
  );
}

function isMonophonic(heard: Heard, modulation: ModulationHypothesis): boolean {
  const last = modulation.end ?? heard.eventIndex;
  for (let event = modulation.start; event <= last; event++)
    if (soundingAt(heard, event).length > 1) return false;
  return true;
}

/** The chord a modulation turns on, heard in both keys, over its own span. */
function pivotOf(
  modulation: ModulationHypothesis,
  chord: ChordHypothesis,
): SuccessionHypothesis {
  return {
    kind: "Succession",
    id: `${pivotChord.id}:${modulation.id}`,
    layer: "Key",
    label: `${chord.label} pivot`,
    claim: `${chord.label} belongs to both keys of ${modulation.label.replace(" → ", " and ")}, heard first in the old key and then in the new.`,
    pattern: pivotChord,
    start: chord.start,
    end: chord.end,
    status: modulation.status,
    fit: 1,
    restsOn: [modulation.id, chord.id],
    reasons: [
      {
        condition: techniqueConditions.pivot,
        isMet: true,
        noteIds: [],
        via: modulation.id,
      },
    ],
  };
}

function techniqueOf(
  modulation: ModulationHypothesis,
  pattern: Pattern,
  alsoRestsOn: readonly string[],
): SuccessionHypothesis {
  const isSequential = pattern === sequentialModulation;
  return {
    kind: "Succession",
    id: `${pattern.id}:${modulation.id}`,
    layer: "Key",
    label: `${modulation.label} (${isSequential ? "sequential" : "monophonic"})`,
    claim: isSequential
      ? `A sequence carries the music from ${modulation.label.replace(" → ", " to ")}.`
      : `A single line carries the music from ${modulation.label.replace(" → ", " to ")}.`,
    pattern,
    start: modulation.start,
    end: modulation.end,
    status: modulation.status,
    fit: 1,
    restsOn: [modulation.id, ...alsoRestsOn],
    reasons: [
      {
        condition: isSequential
          ? techniqueConditions.sequential
          : techniqueConditions.monophonic,
        isMet: true,
        noteIds: [],
        via: modulation.id,
      },
    ],
  };
}
