import type { NoteLook } from "#state/score/noteColoring.ts";
import { cueShapes } from "#web/score-glow-cues.ts";
import { ownGlowShapes, paleLineShapes } from "#web/score-glow-own.ts";
import type { StaffLines } from "#web/score-glow-placement.ts";
import type { Head, Shape } from "#web/score-glow-shape.ts";

/** Every shape drawn behind a colored note head on a staff: its glow, its cue if it is raised or lowered, and its pale line. */
export function glowShapes(
  look: NoteLook,
  head: Head,
  lines: StaffLines,
): Shape[] {
  return [
    ...ownGlowShapes(look, head, lines),
    ...(look.cue ? cueShapes(look.cue, head, lines) : []),
    ...paleLineShapes(look, head),
  ];
}
