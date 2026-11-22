import { blurIn, svgElement } from "#web/score-glow-defs.ts";
import { blurOf, type GlowLayer } from "#web/score-glow-shape.ts";

/** The groups note colors are drawn into, from the bottom up. */
export type ColorLayer = Exclude<GlowLayer, "HeadOutlines"> | "AccidentalFills";

/** A box in the units of the drawing. */
export type Extent = Readonly<{
  left: number;
  right: number;
  top: number;
  bottom: number;
}>;

type Layers = {
  groups: Map<ColorLayer, Element>;
  /** Shapes drawn with no fill in each blurred layer, so that the blur's region always takes in the whole of the music colored. */
  spacers: Element[];
  extent: Extent | undefined;
};

/** Marks elements already colored, so that drawing more of a single line colors only what is new. */
export const COLORED = "data-note-colored";

const ORDER: readonly ColorLayer[] = [
  "Bands",
  "Glow",
  "Cues",
  "CueBloom",
  "CueSoft",
  "CueBlur",
  "PaleLines",
  "AccidentalFills",
];
/** How far around the staves colored the blurred layers' regions reach, since glows reach out to ledger lines. */
const SPACER_MARGIN = { sideways: 20, upDown: 60 };

const layersByPart = new WeakMap<Element, Layers>();

/**
 * A group drawn beneath the notation within the outermost group holding an element, made when first needed.
 * That outermost group holds a line of music, or a stretch of a single line, with its staff lines drawn first.
 */
export function layerFor(
  element: Element,
  layer: ColorLayer,
): Element | undefined {
  const part = partOf(element);
  return part && layersOf(part).groups.get(layer);
}

/** Widens the blurred layers holding an element so that their blur reaches over a staff's extent. */
export function coverExtent(element: Element, extent: Extent) {
  const part = partOf(element);
  if (!part) return;
  const layers = layersOf(part);
  const grown = union(layers.extent, extent);
  if (layers.extent && isWithin(grown, layers.extent)) return;
  layers.extent = grown;
  for (const spacer of layers.spacers) setBox(spacer, grown);
}

function partOf(element: Element): Element | undefined {
  let part: Element | null = element;
  while (part?.parentElement && !(part.parentElement instanceof SVGSVGElement))
    part = part.parentElement;
  return part && part !== element ? part : undefined;
}

function layersOf(part: Element): Layers {
  const existing = layersByPart.get(part);
  if (existing) return existing;
  const container = svgElement("g", { class: "note-colors" });
  const layers: Layers = { groups: new Map(), spacers: [], extent: undefined };
  const svg = part.closest("svg");
  for (const layer of ORDER) {
    const group = svgElement("g", {});
    const blur = layer === "AccidentalFills" ? undefined : blurOf(layer);
    if (blur !== undefined && svg) {
      group.setAttribute("filter", blurIn(svg, blur));
      const spacer = svgElement("rect", { fill: "none" });
      group.append(spacer);
      layers.spacers.push(spacer);
    }
    container.append(group);
    layers.groups.set(layer, group);
  }
  part.prepend(container);
  layersByPart.set(part, layers);
  return layers;
}

function union(extent: Extent | undefined, other: Extent): Extent {
  if (!extent) return other;
  return {
    left: Math.min(extent.left, other.left),
    right: Math.max(extent.right, other.right),
    top: Math.min(extent.top, other.top),
    bottom: Math.max(extent.bottom, other.bottom),
  };
}

function isWithin(extent: Extent, other: Extent): boolean {
  return (
    extent.left >= other.left &&
    extent.right <= other.right &&
    extent.top >= other.top &&
    extent.bottom <= other.bottom
  );
}

function setBox(spacer: Element, { left, right, top, bottom }: Extent) {
  const { sideways, upDown } = SPACER_MARGIN;
  spacer.setAttribute("x", String(left - sideways));
  spacer.setAttribute("y", String(top - upDown));
  spacer.setAttribute("width", String(right - left + 2 * sideways));
  spacer.setAttribute("height", String(bottom - top + 2 * upDown));
}
