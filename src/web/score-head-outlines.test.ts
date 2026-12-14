// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { svgElement } from "#web/score-glow-defs.ts";
import { othersMaskIn } from "#web/score-head-outlines.ts";

/** Draws a note with two heads and a stem, as the renderer groups them, and gives its first head. */
function chordHead(): { svg: SVGSVGElement; head: Element } {
  const svg = svgElement("svg", {}) as SVGSVGElement;
  const note = svgElement("g", {});
  const heads = [0, 10].map((y) => {
    const head = svgElement("g", { class: "vf-notehead" });
    head.append(svgElement("path", { d: `M0 ${y}h10v8h-10Z` }));
    return head;
  });
  const stem = svgElement("g", { class: "vf-stem" });
  stem.append(svgElement("path", { d: "M10 0v40" }));
  note.append(...heads, stem);
  svg.append(note);
  document.body.append(svg);
  return { svg, head: heads[0] as Element };
}

function maskOf(svg: SVGSVGElement, reference: string | undefined) {
  const id = /^url\(#(.+)\)$/.exec(reference ?? "")?.[1] ?? "";
  return svg.querySelector(`[id="${id}"]`);
}

describe("othersMaskIn", () => {
  it("hides the note's other heads and its stem", () => {
    const { svg, head } = chordHead();
    expect(
      maskOf(svg, othersMaskIn(svg, head))?.querySelectorAll("path[fill=black]")
        .length,
    ).toBe(2);
  });

  // A mask's region is set aside as an image each time the score is redrawn, so a region much larger than the outline slows every key press.
  it("covers only the box of the outline it is applied to, with a margin", () => {
    const { svg, head } = chordHead();
    const mask = maskOf(svg, othersMaskIn(svg, head));
    expect(
      ["maskUnits", "x", "y", "width", "height"].map((name) =>
        mask?.getAttribute(name),
      ),
    ).toEqual(["objectBoundingBox", "-0.5", "-0.5", "2", "2"]);
  });
});
