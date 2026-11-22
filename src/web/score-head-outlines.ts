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

function maskHiding(paths: readonly Element[]): Element {
  const everywhere = { x: -1e6, y: -1e6, width: 2e6, height: 2e6 };
  const mask = svgElement("mask", {
    maskUnits: "userSpaceOnUse",
    ...everywhere,
  });
  mask.append(svgElement("rect", { ...everywhere, fill: "white" }));
  for (const path of paths) {
    const copy = path.cloneNode() as Element;
    copy.setAttribute("fill", "black");
    copy.setAttribute("stroke", "black");
    mask.append(copy);
  }
  return mask;
}
