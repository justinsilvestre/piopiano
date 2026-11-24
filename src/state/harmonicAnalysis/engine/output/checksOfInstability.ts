/**
 * Checks of a run of the engine that need no expert analysis to compare against, read off the instability of each event under a way of hearing.
 * An authentic cadence should bring the music to rest within its key, so a phrase whose goal does not has probably been cut in the wrong place.
 * A note outside its chord that is never left by step points to a wrong chord or a missed change of chord.
 * An event with no chord or no key has no reading to measure it against.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { CadenceHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  nextInLine,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Instability,
  instabilityAt,
} from "#state/harmonicAnalysis/engine/output/instability.ts";
import {
  segmentAt,
  type WayOfHearing,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";

/** The instability of every event heard, under the way of hearing, as the snapshot leaves it. */
export function instabilitiesOf(
  snapshot: Snapshot,
  way: WayOfHearing,
): readonly Instability[] {
  return snapshot.heard.events.map((_, event) =>
    instabilityAt(snapshot.heard, snapshot.hypotheses, way, event),
  );
}

/** How far an event is from rest within its key: its chord from what governs it, and its notes from the chord. Absent where no chord is heard. */
export function withinKey(instability: Instability): number | undefined {
  const { chord, notes } = instability;
  return chord && notes && chord.sum + notes.sum;
}

/** The goal of a cadence that ends a phrase of the way of hearing, with how far from rest the music is there and just before. */
export type CadenceFall = Readonly<{
  cadence: CadenceHypothesis;
  phraseId: string;
  /** The event at which the cadence's goal chord begins. */
  goal: number;
  atGoal: number | undefined;
  /** The same measure at the event before the goal. */
  before: number | undefined;
  /** The least the measure comes to at any earlier event of the phrase. */
  lowestBefore: number | undefined;
}>;

/** The cadences that end the phrases on the way of hearing's path, in order. */
export function cadenceFallsOf(
  snapshot: Snapshot,
  way: WayOfHearing,
): readonly CadenceFall[] {
  const within = instabilitiesOf(snapshot, way).map(withinKey);
  return (way.Phrase ?? []).flatMap((segment) => {
    const heard = snapshot.hypotheses.get(segment.id);
    if (heard?.kind !== "Phrase" || heard.pattern !== phrase) return [];
    const cadence = snapshot.hypotheses.get(heard.cadenceIds.at(-1) ?? "");
    if (cadence?.kind !== "Cadence") return [];
    const earlier = within
      .slice(heard.start, heard.goal)
      .flatMap((each) => each ?? []);
    return [
      {
        cadence,
        phraseId: heard.id,
        goal: heard.goal,
        atGoal: within[heard.goal],
        before: within[heard.goal - 1],
        lowestBefore: earlier.length > 0 ? Math.min(...earlier) : undefined,
      },
    ];
  });
}

/** Whether an authentic cadence fails to bring the music nearer to rest at its goal than it was just before. */
export function failsToFall(fall: CadenceFall): boolean {
  const { atGoal, before } = fall;
  return (
    fall.cadence.cadence === "Authentic" &&
    atGoal !== undefined &&
    before !== undefined &&
    atGoal >= before
  );
}

/** The ids of the notes outside the chord of the way of hearing that their lines left by anything but a step, in the order they begin. */
export function notesNeverResolved(
  snapshot: Snapshot,
  way: WayOfHearing,
): readonly number[] {
  const { heard } = snapshot;
  const outside = new Set(
    instabilitiesOf(snapshot, way).flatMap((each) =>
      (each.notes?.items ?? []).flatMap((item) =>
        item.kind === "NoteOutsideChord" || item.kind === "NoteOutsideScale"
          ? [item.noteId]
          : [],
      ),
    ),
  );
  return [...outside]
    .sort((first, second) => first - second)
    .filter((id) => {
      const note = noteOf(heard, id);
      const after = note && nextInLine(heard, note);
      return (
        note !== undefined &&
        after !== undefined &&
        !isStep(note.midi, after.midi)
      );
    });
}

/** The events at which the way of hearing takes no chord, or no key. */
export function eventsWithoutReading(
  snapshot: Snapshot,
  way: WayOfHearing,
): readonly number[] {
  return snapshot.heard.events
    .map((_, event) => event)
    .filter(
      (event) =>
        segmentAt(way, "Chord", event) === undefined ||
        segmentAt(way, "Key", event) === undefined,
    );
}
