/** What a way of hearing holds after an event, for the screen, read from the engine's snapshot after that event alone. */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { expectationsHeard } from "#state/harmonicAnalysis/engine/expectations/expectationsHeard.ts";
import { expectationsShown } from "#state/harmonicAnalysis/engine/output/toExpectationsShown.ts";
import {
  type TensionColumnFinder,
  tensionColumnFinder,
} from "#state/harmonicAnalysis/engine/output/toTension.ts";
import {
  likeliestWayOfHearing,
  segmentAt,
  type WayOfHearing,
  wayOfHearingThrough,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import type { ExpectationShown } from "#state/harmonicAnalysis/hearing.ts";

/**
 * What the way of hearing expects after the snapshot's event, and how the music has answered so far.
 * The way of hearing is the likeliest, or, given a hypothesis the snapshot ranks, the likeliest that takes it.
 */
export function expectationsOf(
  snapshot: Pick<
    Snapshot,
    "heard" | "hypotheses" | "expectations" | "rankings"
  >,
  throughId?: string,
): readonly ExpectationShown[] {
  const { heard, hypotheses, expectations } = snapshot;
  const way = wayOf(snapshot, throughId);
  const keyAt = (event: number) => {
    const key = hypotheses.get(segmentAt(way, "Key", event)?.id ?? "");
    return key?.kind === "Key" ? key.key : undefined;
  };
  return expectationsShown(
    { heard, hypotheses, keyAt },
    expectationsHeard(expectations, hypotheses, way),
  );
}

/** How far each event heard so far lies from rest under the way of hearing, as it is heard after the snapshot's event. */
export function tensionOf(
  snapshot: Pick<Snapshot, "heard" | "hypotheses" | "rankings">,
  throughId?: string,
): TensionColumnFinder {
  const way = wayOf(snapshot, throughId);
  return tensionColumnFinder(snapshot.heard, snapshot.hypotheses, way);
}

/** A hypothesis the snapshot does not rank leaves the likeliest way of hearing. */
function wayOf(
  snapshot: Pick<Snapshot, "rankings">,
  throughId: string | undefined,
): WayOfHearing {
  const through =
    throughId === undefined
      ? undefined
      : wayOfHearingThrough(snapshot.rankings, throughId);
  return through ?? likeliestWayOfHearing(snapshot.rankings);
}
