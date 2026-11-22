import type { WrittenAccidental } from "#state/score/noteColoring.ts";
import { safely } from "#web/safely.ts";
import { layerFor } from "#web/score-color-layers.ts";
import type { VexModifier, VexNote } from "#web/score-drawn-note.ts";
import { svgElement } from "#web/score-glow-defs.ts";

/** How far a double sharp's square lies inside the sign's box, and how round its corners are. */
const SQUARE_INSET = 0.3;
const SQUARE_CORNER = 1.2;

/** A written accidental found beside a chord's note: its kind, and the sign drawn for it with the box around the sign. */
export type DrawnAccidental = Readonly<{
  kind: WrittenAccidental;
  sign: Readonly<{ path: SVGPathElement; box: DOMRect }> | undefined;
}>;

const ACCIDENTALS = new Map<string, WrittenAccidental>([
  ["#", "Sharp"],
  ["b", "Flat"],
  ["n", "Natural"],
  ["##", "DoubleSharp"],
  ["bb", "DoubleFlat"],
]);

/** The accidental VexFlow placed before a chord's note, counting the chord's notes from the lowest. */
export function accidentalAt(
  vexNote: VexNote | undefined,
  modifiers: Element | undefined,
  index: number,
): DrawnAccidental | undefined {
  const modifier = vexNote?.modifiers?.find(
    (each) =>
      safely(() => each.getCategory?.()) === "accidentals" &&
      each.index === index,
  );
  const kind = modifier && ACCIDENTALS.get(modifier.type ?? "");
  if (!modifier || !kind) return undefined;
  const path = modifiers && signOf(modifiers, vexNote, modifier, index);
  const box = path && safely(() => path.getBBox());
  return { kind, sign: path && box && { path, box } };
}

/**
 * Fills a written accidental's sign beneath the notation: the holes of most signs, such as the middle of a sharp or the bowl of a flat,
 * or the rounded square a double sharp sits in, since it has none.
 */
export function fillAccidental({ kind, sign }: DrawnAccidental, color: string) {
  if (!sign) return;
  if (kind === "DoubleSharp") fillSquareBehind(sign.path, sign.box, color);
  else fillHoles(sign.path, color);
}

/** Fills the holes of a drawn sign. Staff lines show through the fill, which lies beneath them. */
export function fillHoles(sign: SVGPathElement, color: string) {
  const holes = (sign.getAttribute("d") ?? "").split(/(?=M)/).slice(1).join("");
  const layer = layerFor(sign, "AccidentalFills");
  if (holes === "" || !layer) return;
  layer.append(svgElement("path", { d: holes, fill: color }));
}

function fillSquareBehind(sign: SVGPathElement, box: DOMRect, color: string) {
  const layer = layerFor(sign, "AccidentalFills");
  if (!layer) return;
  layer.append(
    svgElement("rect", {
      x: box.x + SQUARE_INSET,
      y: box.y + SQUARE_INSET,
      width: Math.max(0, box.width - 2 * SQUARE_INSET),
      height: Math.max(0, box.height - 2 * SQUARE_INSET),
      rx: SQUARE_CORNER,
      fill: color,
    }),
  );
}

/**
 * The drawn sign of an accidental: of the shapes drawn beside the chord, the one level with its note
 * whose right edge lies nearest where VexFlow placed the accidental's.
 */
function signOf(
  modifiers: Element,
  vexNote: VexNote | undefined,
  accidental: VexModifier,
  index: number,
): SVGPathElement | undefined {
  const y = safely(() => vexNote?.getYs?.()[index]);
  const start = safely(() => vexNote?.getModifierStartXY?.(1, index).x);
  if (y === undefined || start === undefined) return undefined;
  const right = start + (accidental.x_shift ?? 0);
  let nearest: SVGPathElement | undefined;
  let distance = Number.POSITIVE_INFINITY;
  for (const path of modifiers.querySelectorAll("path")) {
    const box = path.getBBox();
    const gap = Math.abs(box.x + box.width - right);
    if (y < box.y || y > box.y + box.height || gap >= distance) continue;
    nearest = path;
    distance = gap;
  }
  return distance < 3 ? nearest : undefined;
}
