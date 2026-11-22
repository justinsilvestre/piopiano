import type { Cue } from "#state/score/noteColoring.ts";
import { BAND_HEIGHT, bandBox, RIM_STROKE } from "#web/score-glow-own.ts";
import {
  type Placement,
  placementAt,
  type StaffLines,
} from "#web/score-glow-placement.ts";
import {
  blurOf,
  centerXOf,
  centerYOf,
  type Head,
  type Shape,
} from "#web/score-glow-shape.ts";

const CUE_OPACITY = 0.9;
/** The share of a sharp cap's height drawn at full strength before it fades out downward. */
const CAP_HOLD = 0.4;
/** How far above a line note's center its sharp cap starts, and how far below it ends (above it when negative). */
const CAP_ON_LINE = { above: 8.2, below: -0.4 };
/** How far above and below the center of a space note over the staff its sharp cap reaches. */
const CAP_OPEN = { above: 8, below: 0.4 };
const CAP_BLOOM_STROKE = 8;
const SHARP_BAND_GAP = 0.4;
const SHARP_BAND_HEIGHT = 5.5;
const FLAT_PATCH_REACH = 6;
const FLAT_PATCH_GAP = 0.5;
const FLAT_STREAK = { reach: 9.5, halfHeight: 2.4, above: 1.3, past: 0.6 };
const FLAT_SHADE = { above: 1, past: 3 };

/** The shapes marking a note raised or lowered a half step, drawn over its own glow. */
export function cueShapes(cue: Cue, head: Head, lines: StaffLines): Shape[] {
  const at = placementAt(lines, centerYOf(head));
  return cue.kind === "Sharp"
    ? sharpShapes(cue.color, head, at)
    : flatShapes(cue.color, head, at);
}

/** A cap over the top of the head, or, in a space with a line above, a band across the top of the space. */
function sharpShapes(color: string, head: Head, at: Placement): Shape[] {
  if (at.isOnLine) return capShapes(color, head, at, CAP_ON_LINE);
  if (at.isOpenAbove) return capShapes(color, head, at, CAP_OPEN);
  const top = at.y - at.step + SHARP_BAND_GAP;
  return [
    {
      layer: "Cues",
      tag: "rect",
      geometry: bandBox(head, top, SHARP_BAND_HEIGHT),
      paint: { kind: "Sideways", color },
      fade: "Down",
    },
  ];
}

/**
 * A bright rim over the top of the head with a wider bloom around it, fading out downward into the note's own glow.
 * Where a line lies above, the bloom starts lower, so that its blur stops at the line.
 */
function capShapes(
  color: string,
  head: Head,
  at: Placement,
  reach: { above: number; below: number },
): Shape[] {
  const bottom = at.y + reach.below;
  const top = at.y - reach.above;
  const lineAbove = at.isOnLine ? at.y - 2 * at.step : undefined;
  const bloomTop =
    lineAbove === undefined
      ? top
      : Math.max(top, lineAbove + (blurOf("CueBloom") ?? 0));
  const cap = (layer: "CueBloom" | "CueBlur", from: number, stroke: number) =>
    ({
      layer,
      tag: "path",
      geometry: { d: head.outline },
      paint: {
        kind: "Downward",
        color,
        top: from,
        bottom,
        hold: CAP_HOLD,
        isWide: layer === "CueBloom",
      },
      stroke,
    }) satisfies Shape;
  return [
    cap("CueBloom", bloomTop, CAP_BLOOM_STROKE),
    cap("CueBlur", top, RIM_STROKE),
  ];
}

/** A patch in the space below a line note, a streak along the line below a space note, or, with no line below, shading under it. */
function flatShapes(color: string, head: Head, at: Placement): Shape[] {
  if (at.isOnLine) return [flatPatch(color, head, at)];
  if (at.isOpenBelow) return [flatShade(color, head, at)];
  return [flatStreak(color, head, at)];
}

function flatPatch(color: string, head: Head, at: Placement): Shape {
  const half = head.box.width / 2 + FLAT_PATCH_REACH;
  return {
    layer: "Cues",
    tag: "rect",
    geometry: {
      x: centerXOf(head) - half,
      y: at.y + FLAT_PATCH_GAP,
      width: 2 * half,
      height: 2 * at.step - 2 * FLAT_PATCH_GAP,
    },
    paint: { kind: "Sideways", color },
    fade: "Down",
    opacity: CUE_OPACITY,
  };
}

/** A soft streak against the line below, cut off short of it by the blur, so that nothing passes below the line. */
function flatStreak(color: string, head: Head, at: Placement): Shape {
  const lineBelow = at.y + at.step;
  const blur = blurOf("CueSoft") ?? 0;
  return {
    layer: "CueSoft",
    tag: "ellipse",
    geometry: {
      cx: centerXOf(head),
      cy: lineBelow - FLAT_STREAK.above,
      rx: head.box.width / 2 + FLAT_STREAK.reach,
      ry: FLAT_STREAK.halfHeight,
    },
    paint: { kind: "Solid", color },
    clip: {
      top: at.y - 2 * at.step,
      bottom: lineBelow + FLAT_STREAK.past - blur,
    },
    opacity: CUE_OPACITY,
  };
}

function flatShade(color: string, head: Head, at: Placement): Shape {
  const top = at.y - FLAT_SHADE.above;
  const bandBottom = at.y + BAND_HEIGHT / 2;
  return {
    layer: "CueBlur",
    tag: "rect",
    geometry: bandBox(head, top, bandBottom + FLAT_SHADE.past - top),
    paint: { kind: "Sideways", color },
    fade: "Up",
    opacity: CUE_OPACITY,
  };
}
