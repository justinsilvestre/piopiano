import type { GlowPlace, NoteLook } from "#state/score/noteColoring.ts";
import {
  type Placement,
  placementAt,
  type StaffLines,
} from "#web/score-glow-placement.ts";
import {
  BLUR,
  centerXOf,
  centerYOf,
  type Head,
  type Shape,
  type Span,
} from "#web/score-glow-shape.ts";

/** How wide the stroke around a head's rim is: it reaches half as far beyond the head. */
export const RIM_STROKE = 6;
/** How far a space note's band reaches beyond each side of its head. */
export const BAND_REACH = 8;
export const BAND_HEIGHT = 9;
const STREAK_REACH = 7.2;
const STREAK_HALF_HEIGHT = 2.2;
/** How far a space note's rim may reach past a side of its space with no line drawn. */
const OPEN_REACH = 6;
const OUTER_PALE_LINE = 2.8;
const INNER_PALE_LINE = 1.5;
/** A glow moved off its head is fainter, since no head covers its middle. */
const MOVED_OPACITY = 0.6;
const STEPS: Record<GlowPlace, number> = {
  Head: 0,
  NoteAbove: -1,
  NoteBelow: 1,
};

/** The note's own glow: a rim around its head, with a streak along its line or a band filling its space. */
export function ownGlowShapes(
  look: NoteLook,
  head: Head,
  lines: StaffLines,
): Shape[] {
  const atHead = placementAt(lines, centerYOf(head));
  const shift = STEPS[look.glowAt] * atHead.step;
  const at = placementAt(lines, atHead.y + shift);
  const rim = rimOf(look.glow, head, shift);
  const shapes = at.isOnLine
    ? [rim, streakOf(look.glow, head, at)]
    : [bandOf(look.glow, head, at), { ...rim, clip: spaceClipOf(at) }];
  return shift === 0
    ? shapes
    : shapes.map((shape) => ({ ...shape, opacity: MOVED_OPACITY }));
}

/** A pale line around the outside of the head, and a thinner one inside a hollow head. */
export function paleLineShapes(look: NoteLook, head: Head): Shape[] {
  const [outer = "", ...inner] = head.outline.split(/(?=M)/);
  const line = (d: string, stroke: number): Shape => ({
    layer: "PaleLines",
    tag: "path",
    geometry: { d },
    paint: { kind: "Solid", color: look.paleLine },
    stroke,
    isHollow: true,
  });
  return inner.length === 0
    ? [line(outer, OUTER_PALE_LINE)]
    : [line(outer, OUTER_PALE_LINE), line(inner.join(""), INNER_PALE_LINE)];
}

function rimOf(color: string, head: Head, shift: number): Shape {
  return {
    layer: "Glow",
    tag: "path",
    geometry:
      shift === 0
        ? { d: head.outline }
        : { d: head.outline, transform: `translate(0 ${shift})` },
    paint: { kind: "Solid", color },
    stroke: RIM_STROKE,
  };
}

function streakOf(color: string, head: Head, at: Placement): Shape {
  return {
    layer: "Glow",
    tag: "ellipse",
    geometry: {
      cx: centerXOf(head),
      cy: at.y,
      rx: head.box.width / 2 + STREAK_REACH,
      ry: STREAK_HALF_HEIGHT,
    },
    paint: { kind: "Solid", color },
  };
}

function bandOf(color: string, head: Head, at: Placement): Shape {
  const fade = at.isOpenBelow ? "Down" : at.isOpenAbove ? "Up" : undefined;
  return {
    layer: "Bands",
    tag: "rect",
    geometry: bandBox(head, at.y - BAND_HEIGHT / 2, BAND_HEIGHT),
    paint: { kind: "Sideways", color },
    ...(fade && { fade }),
  };
}

/** A box as wide as a space note's band, from a height down. */
export function bandBox(head: Head, top: number, height: number) {
  const half = head.box.width / 2 + BAND_REACH;
  return { x: centerXOf(head) - half, y: top, width: 2 * half, height };
}

/**
 * The heights a space note's rim is kept within: the lines bounding its space, pulled in by the blur
 * so that the blurred color still stops at them, or past a side with no line drawn.
 */
function spaceClipOf(at: Placement): Span {
  return {
    top: at.y - at.step + (at.isOpenAbove ? -OPEN_REACH : BLUR),
    bottom: at.y + at.step + (at.isOpenBelow ? OPEN_REACH : -BLUR),
  };
}
