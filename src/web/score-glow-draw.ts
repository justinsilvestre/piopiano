import type { NoteLook } from "#state/score/noteColoring.ts";
import { safely } from "#web/safely.ts";
import { coverExtent, type Extent, layerFor } from "#web/score-color-layers.ts";
import type { Drawing } from "#web/score-drawn-note.ts";
import { clipIn, fadeIn, svgElement } from "#web/score-glow-defs.ts";
import { paintIn } from "#web/score-glow-paints.ts";
import type { StaffLines } from "#web/score-glow-placement.ts";
import type { Shape } from "#web/score-glow-shape.ts";
import { glowShapes } from "#web/score-glow-shapes.ts";
import { othersMaskIn, outlineGroupFor } from "#web/score-head-outlines.ts";

/** A staff as drawn: the heights of its lines, and the box it takes up. */
export type DrawnStaff = Readonly<{ lines: StaffLines; extent: Extent }>;

const glowsByHead = new WeakMap<Element, Element[]>();

/** Measures a note head and prepares the drawing of its glow, cue, pale line, and outline on a staff. */
export function glowDrawing(
  head: Element,
  look: NoteLook,
  staff: DrawnStaff,
): Drawing | undefined {
  const path = head.querySelector("path");
  const svg = head.closest("svg");
  const box = path && safely(() => path.getBBox());
  if (!path || !svg || !box) return undefined;
  const outline = path.getAttribute("d") ?? "";
  const shapes = glowShapes(look, { outline, box }, staff.lines);
  return () => {
    coverExtent(head, staff.extent);
    glowsByHead.set(head, drawShapes(svg, head, shapes));
  };
}

/** Shows or hides what was drawn for a note head, so that a mark on the head can stand in place of its color. */
export function showGlow(head: Element, isShown: boolean) {
  for (const element of glowsByHead.get(head) ?? [])
    if (isShown) element.removeAttribute("display");
    else element.setAttribute("display", "none");
}

function drawShapes(
  svg: SVGSVGElement,
  head: Element,
  shapes: readonly Shape[],
): Element[] {
  return shapes.flatMap((shape) => {
    const layer =
      shape.layer === "HeadOutlines"
        ? outlineGroupFor(head)
        : layerFor(head, shape.layer);
    if (!layer) return [];
    const element = elementOf(svg, shape);
    const mask = shape.layer === "HeadOutlines" && othersMaskIn(svg, head);
    if (mask) element.setAttribute("mask", mask);
    layer.append(element);
    return [element];
  });
}

function elementOf(svg: SVGSVGElement, shape: Shape): Element {
  const element = svgElement(shape.tag, shape.geometry);
  const paint = paintIn(svg, shape.paint);
  element.setAttribute("fill", shape.isHollow ? "none" : paint);
  if (shape.stroke !== undefined) {
    element.setAttribute("stroke", paint);
    element.setAttribute("stroke-width", String(shape.stroke));
    element.setAttribute("stroke-linejoin", "round");
  }
  if (shape.clip) element.setAttribute("clip-path", clipIn(svg, shape.clip));
  if (shape.fade) element.setAttribute("mask", fadeIn(svg, shape.fade));
  if (shape.opacity !== undefined)
    element.setAttribute("opacity", String(shape.opacity));
  return element;
}
