import { defined, svgElement } from "#web/score-glow-defs.ts";

let masksMade = 0;

/** A group drawn last within the note a head belongs to, so that it lies over the note's heads, made when first needed. */
export function outlineGroupFor(head: Element): Element | undefined {
  const note = head.parentElement;
  if (!note) return undefined;
  const existing = note.querySelector(":scope > g.note-head-outlines");
  if (existing) return existing;
  const group = svgElement("g", { class: "note-head-outlines" });
  note.append(group);
  return group;
}

/** A mask hiding whatever is drawn over the other heads and the stem of a head's note, or undefined when there are none. */
export function othersMaskIn(
  svg: SVGSVGElement,
  head: Element,
): string | undefined {
  const others = [
    ...(head.parentElement?.querySelectorAll(
      ":scope > .vf-notehead path, :scope > .vf-stem path",
    ) ?? []),
  ].filter((path) => !head.contains(path));
  if (others.length === 0) return undefined;
  masksMade += 1;
  return defined(svg, `others ${masksMade}`, () => maskHiding(others));
}

/**
 * The region a mask covers, as a share of the box of the outline it is applied to, wide enough to take in the outline's stroke.
 * Browsers set aside an image the size of a mask's region each time they draw it, so a region far larger than the outline makes every redraw of the score slow.
 */
const MASK_REGION = { x: -0.5, y: -0.5, width: 2, height: 2 };

function maskHiding(paths: readonly Element[]): Element {
  const mask = svgElement("mask", {
    maskUnits: "objectBoundingBox",
    ...MASK_REGION,
  });
  const everywhere = { x: -1e6, y: -1e6, width: 2e6, height: 2e6 };
  mask.append(svgElement("rect", { ...everywhere, fill: "white" }));
  for (const path of paths) {
    const copy = path.cloneNode() as Element;
    copy.setAttribute("fill", "black");
    copy.setAttribute("stroke", "black");
    mask.append(copy);
  }
  return mask;
}
