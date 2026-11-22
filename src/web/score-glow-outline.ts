import type { Head, Shape } from "#web/score-glow-shape.ts";

/** How wide the strokes of a head's outline are. They are drawn over the head's edge, half on the head and half beside it. */
const OUTER_STROKE = 0.9;
const INNER_STROKE = 0.6;

/** A thin line in a color along the edge of a note head, and a thinner one along the hole of a hollow head. */
export function headOutlineShapes(color: string, head: Head): Shape[] {
  const [outer = "", ...inner] = head.outline.split(/(?=M)/);
  const line = (d: string, stroke: number): Shape => ({
    layer: "HeadOutlines",
    tag: "path",
    geometry: { d },
    paint: { kind: "Solid", color },
    stroke,
    isHollow: true,
  });
  return inner.length === 0
    ? [line(outer, OUTER_STROKE)]
    : [line(outer, OUTER_STROKE), line(inner.join(""), INNER_STROKE)];
}
