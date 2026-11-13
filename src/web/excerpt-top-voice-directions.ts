import { staffOf } from "#web/excerpt-pitch.ts";

const UPPER_STAFF = 1;

/**
 * Removes the upper staff's directions (dynamics, hairpins, words) that were written in a voice the adaptation drops.
 * A direction belongs to the voice of the note written just before it, or of the note after it when a backup comes first.
 * Directions of the lower staff, tempo marks, and directions in a voice that keeps a note stay.
 */
export function removeDroppedVoiceDirections(
  measure: Element,
  kept: Set<Element>,
) {
  const keptVoices = new Set(
    [...kept].map((note) => voiceOf(note)).filter((voice) => voice !== null),
  );
  for (const [direction, voice] of voicesOfDirections(measure))
    if (isRemovable(direction, voice, keptVoices)) direction.remove();
}

function isRemovable(
  direction: Element,
  voice: string | null,
  keptVoices: Set<string | null>,
): boolean {
  return (
    voice !== null &&
    !keptVoices.has(voice) &&
    staffOf(direction) === UPPER_STAFF &&
    !direction.querySelector("metronome, sound[tempo]")
  );
}

function voicesOfDirections(measure: Element): Map<Element, string | null> {
  const voices = new Map<Element, string | null>();
  let waiting: Element[] = [];
  let current: string | null = null;
  for (const child of measure.children) {
    if (child.tagName === "direction") {
      voices.set(child, current);
      if (current === null) waiting.push(child);
    } else if (child.tagName === "backup" || child.tagName === "forward") {
      current = null;
    } else if (child.tagName === "note") {
      current = voiceOf(child);
      for (const direction of waiting) voices.set(direction, current);
      waiting = [];
    }
  }
  return voices;
}

function voiceOf(note: Element): string | null {
  return note.querySelector(":scope > voice")?.textContent ?? null;
}
