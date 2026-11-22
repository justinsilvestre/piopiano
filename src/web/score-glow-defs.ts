/** Definitions shared by the shapes drawn behind colored notes in one image: clip paths, masks, filters, and gradients. */

import type { Span } from "#web/score-glow-shape.ts";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const FADES = {
  Down: [
    [0, "#fff"],
    [0.62, "#fff"],
    [1, "#000"],
  ],
  Up: [
    [0, "#000"],
    [0.75, "#fff"],
    [1, "#fff"],
  ],
} as const;

type Defs = {
  element: SVGDefsElement;
  prefix: string;
  ids: Map<string, string>;
};

const defsBySvg = new WeakMap<SVGSVGElement, Defs>();
let defsMade = 0;

/** A clip path keeping shapes within a span of heights, shared by every shape in the image that needs the same. */
export function clipIn(svg: SVGSVGElement, { top, bottom }: Span): string {
  return defined(svg, `clip ${round(top)} ${round(bottom)}`, () => {
    const clip = svgElement("clipPath", { clipPathUnits: "userSpaceOnUse" });
    clip.append(
      svgElement("rect", { x: -1e6, width: 2e6, y: top, height: bottom - top }),
    );
    return clip;
  });
}

/** A mask fading a shape out over its own height, downward or upward. */
export function fadeIn(svg: SVGSVGElement, way: "Down" | "Up"): string {
  return defined(svg, `fade ${way}`, (id) => {
    const mask = svgElement("mask", { maskContentUnits: "objectBoundingBox" });
    const paint = svgElement("linearGradient", {
      id: `${id}-paint`,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
    });
    for (const [offset, color] of FADES[way])
      paint.append(svgElement("stop", { offset, "stop-color": color }));
    mask.append(
      paint,
      svgElement("rect", { width: 1, height: 1, fill: `url(#${id}-paint)` }),
    );
    return mask;
  });
}

/** A filter blurring by a standard deviation, in the units of the drawing. */
export function blurIn(svg: SVGSVGElement, amount: number): string {
  return defined(svg, `blur ${amount}`, () => {
    const filter = svgElement("filter", {
      "color-interpolation-filters": "sRGB",
    });
    filter.append(svgElement("feGaussianBlur", { stdDeviation: amount }));
    return filter;
  });
}

/** A reference to a definition in an image, made the first time it is asked for. */
export function defined(
  svg: SVGSVGElement,
  key: string,
  build: (id: string) => Element,
): string {
  const defs = defsOf(svg);
  let id = defs.ids.get(key);
  if (id === undefined) {
    id = `${defs.prefix}${defs.ids.size}`;
    const element = build(id);
    element.setAttribute("id", id);
    defs.element.append(element);
    defs.ids.set(key, id);
  }
  return `url(#${id})`;
}

/** The definitions of an image, made again when the image was cleared since. */
function defsOf(svg: SVGSVGElement): Defs {
  const existing = defsBySvg.get(svg);
  if (existing?.element.parentNode === svg) return existing;
  const element = svgElement("defs", {}) as SVGDefsElement;
  svg.prepend(element);
  defsMade += 1;
  const defs = { element, prefix: `note-glow-${defsMade}-`, ids: new Map() };
  defsBySvg.set(svg, defs);
  return defs;
}

export function svgElement(
  tag: string,
  attributes: Record<string, string | number>,
): Element {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, String(value));
  return element;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
