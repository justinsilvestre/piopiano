/**
 * Keys held offered while the music is away from them by a change of key that no cadence has confirmed.
 * A modulation is confirmed above all by a cadence in the new key, and a change of key without one is a tonicization (Burstein & Straus, pp. 374, 377),
 * even when it lasts for several chords besides applied dominants (p. 386).
 * A passage that goes on to cadence in the home key is heard in that key (Kostka, Payne & Almén, p. 256),
 * a short progression does not change the key (p. 288), and short visits to other keys that return at once are better heard as tonicizations (p. 315).
 * So while the best path of keys is in a key it reached by such a change, the key it left stays offered however far behind it falls there.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** A stretch of events, from `from` up to `to`. */
type Stretch = Readonly<{ from: number; to: number }>;

/**
 * The stretches over which each live hypothesis of a key is held offered, by id:
 * over each stretch of the best path in a key reached by a change no cadence has confirmed,
 * every hypothesis of the key the path was in before the change, as far as it lasts.
 * The key before the change is the key of the last stretch the piece opened in or a cadence confirmed.
 */
export function heldKeysByPlace(
  best: readonly Segment[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
  live: readonly Hypothesis[],
): ReadonlyMap<string, readonly Stretch[]> {
  const held = new Map<string, Stretch[]>();
  let left: string | undefined;
  for (const segment of best) {
    const key = hypotheses.get(segment.id);
    if (key?.kind !== "Key") continue;
    const isFirm = key.start === 0 || key.confirmedBy !== undefined;
    if (isFirm || left === undefined) {
      left = keyId(key.key);
      continue;
    }
    if (keyId(key.key) === left) continue;
    for (const each of live) {
      if (each.kind !== "Key" || keyId(each.key) !== left) continue;
      const from = Math.max(segment.from, each.start);
      const to = Math.min(segment.to, each.end ?? segment.to);
      if (from < to)
        held.set(each.id, [...(held.get(each.id) ?? []), { from, to }]);
    }
  }
  return held;
}
