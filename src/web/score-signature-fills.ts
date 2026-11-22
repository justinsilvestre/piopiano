import type { KeySignature } from "#state/score/keySignature.ts";
import {
  type NoteColoring,
  signatureFills,
} from "#state/score/noteColoring.ts";
import { safely } from "#web/safely.ts";
import { fillHoles } from "#web/score-accidental-fills.ts";
import { COLORED } from "#web/score-color-layers.ts";
import type { Drawing, VexStave } from "#web/score-drawn-note.ts";

/** A key signature drawn in an image, with the middle of the box around it. */
type DrawnSignature = Readonly<{ group: Element; x: number; y: number }>;
/** The key signatures drawn in an image, each measured once however often it is asked for. */
export type SignatureFinder = (svg: SVGSVGElement) => readonly DrawnSignature[];

/** A finder of key signatures, to be used while nothing is drawn into the images it measures. */
export function signatureFinder(): SignatureFinder {
  const found = new Map<SVGSVGElement, DrawnSignature[]>();
  return (svg) => {
    const known = found.get(svg);
    if (known) return known;
    const measured = [...svg.querySelectorAll(".vf-keysignature")].map(
      (group) => {
        const box = (group as SVGGElement).getBBox();
        return { group, x: box.x + box.width / 2, y: box.y + box.height / 2 };
      },
    );
    found.set(svg, measured);
    return measured;
  };
}

/**
 * Finds a measure's key signature and prepares the filling of its signs. When a signature changes, VexFlow may first draw naturals cancelling the old one;
 * the signature's own signs are the last ones drawn.
 */
export function signatureDrawing(
  stave: VexStave | undefined,
  coloring: NoteColoring,
  signature: KeySignature,
  find: SignatureFinder,
): Drawing | undefined {
  const count = Math.abs(signature.fifths);
  const group = count > 0 ? signatureGroupOf(stave, find) : undefined;
  if (!group || group.hasAttribute(COLORED)) return undefined;
  return () => {
    if (group.hasAttribute(COLORED)) return;
    const signs = [...group.querySelectorAll("path")].slice(-count);
    signatureFills(coloring, signature).forEach((color, index) => {
      const sign = signs[index];
      if (sign) fillHoles(sign, color);
    });
    group.setAttribute(COLORED, "");
  };
}

/** The drawn key signature lying on a measure's staff, found by where VexFlow drew the staff. */
function signatureGroupOf(
  stave: VexStave | undefined,
  find: SignatureFinder,
): Element | undefined {
  const left = safely(() => stave?.getX?.());
  const width = safely(() => stave?.getWidth?.());
  const top = safely(() => stave?.getYForLine?.(0));
  const bottom = safely(() => stave?.getYForLine?.(4));
  const svg = safely(() => stave?.getContext?.()?.svg);
  if (
    left === undefined ||
    width === undefined ||
    top === undefined ||
    bottom === undefined ||
    !svg
  )
    return undefined;
  return find(svg).find(
    ({ x, y }) =>
      x >= left && x <= left + width && y >= top - 10 && y <= bottom + 10,
  )?.group;
}
