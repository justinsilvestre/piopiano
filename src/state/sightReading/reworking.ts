/**
 * Changes to an excerpt's notes or rhythm, and the lighter changes that may be added to them where the music needs them.
 */
import { filterMap } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as Augmentation from "#state/sightReading/augmentation.ts";
import * as ChordThinning from "#state/sightReading/chordThinning.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as OctaveShift from "#state/sightReading/octaveShift.ts";
import * as OrnamentRemoval from "#state/sightReading/ornamentRemoval.ts";

/**
 * What the music has that a removal could take away: ornaments, a tremolo between two notes, which has no plain reading, and chords of three or more notes in one voice.
 * Removals of neighbouring stretches of music combine into those of both.
 */
export type Removals = Readonly<{
  hasOrnaments: boolean;
  hasAlternatingTremolo: boolean;
  hasThickChords: boolean;
}>;

export function removalsOf(steps: readonly Step[]): Removals {
  const notes = steps.flatMap((step) => step.notes);
  return {
    hasOrnaments: notes.some(isOrnamented),
    hasAlternatingTremolo: notes.some((note) => note.tremolo === "Alternating"),
    hasThickChords: ChordThinning.hasThickChords(steps),
  };
}

function isOrnamented(note: Note): boolean {
  return note.ornament !== undefined || note.tremolo !== undefined;
}

export function combineRemovals(removals: readonly Removals[]): Removals {
  return {
    hasOrnaments: removals.some((each) => each.hasOrnaments),
    hasAlternatingTremolo: removals.some((each) => each.hasAlternatingTremolo),
    hasThickChords: removals.some((each) => each.hasThickChords),
  };
}

/**
 * Lighter changes to add to a reworking, fewest first, given what its music has and the octave shift that would bring a hand off leger lines, if any:
 * its ornaments or the inner notes of its chords of three or more taken away, where it has any, each alone and then both;
 * then the octave shift, alone and then with each of those removals.
 * A change is offered alone so that music needing only it is not changed further:
 * music read with one hand, for instance, may need no removal for the other hand's ornaments or chords.
 */
export function lightenings(
  removals: Removals,
  shift: readonly [Hand, number] | undefined,
): Adaptation[][] {
  const removed = removalSets(removals);
  if (shift === undefined) return removed;
  const [hand, octaves] = shift;
  return [
    ...removed,
    ...[[], ...removed].map((set) => [
      ...set,
      { kind: "OctaveShift", hand, octaves } satisfies Adaptation,
    ]),
  ];
}

/**
 * The sets of removals the music has something for, each alone and then together.
 * Ornaments are removed only when none of them is a tremolo between two notes.
 */
function removalSets(removals: Removals): Adaptation[][] {
  const needed = filterMap(
    (each) => each,
    [
      ifTrue<Adaptation>(
        removals.hasOrnaments && !removals.hasAlternatingTremolo,
        { kind: "OrnamentsRemoved" },
      ),
      ifTrue<Adaptation>(removals.hasThickChords, { kind: "ThinnedChords" }),
    ],
  );
  const [first, second] = needed;
  if (needed.length === 2 && first && second)
    return [[first], [second], [first, second]];
  return needed.map((each) => [each]);
}

function ifTrue<A>(condition: boolean, value: A): A | undefined {
  return condition ? value : undefined;
}

/**
 * The steps as the given adaptations leave them, or nothing when one of them cannot be made. Adaptations that do not rework single steps,
 * such as keeping the top voice, which follows notes from step to step, or a transposition, are left out.
 */
export function stepsAfter(
  adaptations: readonly Adaptation[],
  steps: readonly Step[],
): readonly Step[] | undefined {
  let current: readonly Step[] | undefined = steps;
  for (const adaptation of adaptations) {
    if (current === undefined) return undefined;
    current = rework(adaptation, current);
  }
  return current;
}

function rework(
  adaptation: Adaptation,
  steps: readonly Step[],
): readonly Step[] | undefined {
  switch (adaptation.kind) {
    case "Augmented":
      return Augmentation.steps(steps);
    case "OrnamentsRemoved":
      return OrnamentRemoval.steps(steps);
    case "ThinnedChords":
      return ChordThinning.steps(steps);
    case "OctaveShift":
      return OctaveShift.steps(adaptation.hand, adaptation.octaves, steps);
    default:
      return steps;
  }
}
