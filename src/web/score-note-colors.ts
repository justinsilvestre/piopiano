import type {
  GraphicalNote,
  MusicSheet,
  OpenSheetMusicDisplay,
  SourceMeasure,
  Staff,
} from "opensheetmusicdisplay";
import type { Staves } from "#state/noteColors.ts";
import type { Letter } from "#state/score/key.ts";
import type { KeySignature } from "#state/score/keySignature.ts";
import * as KeySignatureModule from "#state/score/keySignature.ts";
import {
  type NoteColoring,
  noteLook,
  PLAIN_OUTLINE,
  signatureFills,
  type WrittenAccidental,
} from "#state/score/noteColoring.ts";
import { keySignatureOf } from "#web/score-measures.ts";
import { spellingOf } from "#web/score-notation.ts";
import { midiOf } from "#web/score-steps.ts";

const LETTERS: readonly Letter[] = ["C", "D", "E", "F", "G", "A", "B"];
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
/**
 * How wide the outlines drawn inside note heads are, in the units of VexFlow's drawing, which has ten to a staff space.
 * The plain outline is thinner than the colored one, which marks a note the key signature alters.
 */
const PLAIN_OUTLINE_WIDTH = 0.8;
const COLORED_OUTLINE_WIDTH = 1.25;
/** Marks elements already colored, so that drawing more of a single line colors only what is new. */
const COLORED = "data-note-colored";
const ACCIDENTALS = new Map<string, WrittenAccidental>([
  ["#", "Sharp"],
  ["b", "Flat"],
  ["n", "Natural"],
  ["##", "DoubleSharp"],
  ["bb", "DoubleFlat"],
]);

/** The parts of a VexFlow note that coloring reads. They are not part of OSMD's documented API, so every use is guarded. */
type DrawnNote = GraphicalNote & {
  vfnote?: [VexNote, ...unknown[]];
  getVFNoteSVG?: () => Element | undefined;
  getNoteheadSVGs?: () => Element[];
  getModifierSVGs?: () => Element[];
};
type VexNote = {
  modifiers?: VexModifier[];
  getYs?: () => number[];
  getModifierStartXY?: (position: number, index: number) => { x: number };
};
type VexModifier = {
  getCategory?: () => string;
  type?: string;
  index?: number;
  x_shift?: number;
};
/** A chord's members, lowest first, with the head drawn for each. */
type Member = { note: DrawnNote; head: Element | undefined };

/**
 * Colors the note heads, written accidentals, and key signatures drawn for a score that are not colored yet.
 * The score is drawn by OSMD's VexFlow backend into SVG.
 */
export function colorNotes(
  osmd: OpenSheetMusicDisplay,
  coloring: NoteColoring,
) {
  const signatures = signaturesOf(osmd.Sheet);
  for (const row of osmd.GraphicSheet.MeasureList)
    for (const measure of row) {
      if (!measure || !isColoredStaff(measure.ParentStaff, coloring.staves))
        continue;
      const here =
        signatures.get(measure.parentSourceMeasure)?.[
          osmd.Sheet.Staves.indexOf(measure.ParentStaff)
        ] ?? KeySignatureModule.none;
      for (const chord of chordsOf(measure.staffEntries))
        colorChord(chord, coloring, here);
      colorSignature(measure as { stave?: unknown }, coloring, here);
    }
}

/** Whether a staff is colored: in a part of several staves, the upper staff is its first and the lower its last. */
function isColoredStaff(staff: Staff, staves: Staves): boolean {
  const own = staff.ParentInstrument.Staves;
  switch (staves) {
    case "BothStaves":
      return true;
    case "UpperStaff":
      return own[0] === staff;
    case "LowerStaff":
      return own.length > 1 && own[own.length - 1] === staff;
  }
}

/** The key signature in effect in each measure, by staff. */
function signaturesOf(sheet: MusicSheet): Map<SourceMeasure, KeySignature[]> {
  const signatures = new Map<SourceMeasure, KeySignature[]>();
  let current: KeySignature[] = sheet.Staves.map(() => KeySignatureModule.none);
  for (const measure of sheet.SourceMeasures) {
    current = current.map((signature, staff) => {
      const instruction = measure.getKeyInstruction(staff);
      return instruction ? keySignatureOf(instruction) : signature;
    });
    signatures.set(measure, current);
  }
  return signatures;
}

/** The notes of each chord drawn in a measure, grouped by the element VexFlow drew the chord into. */
function chordsOf(
  entries: { graphicalVoiceEntries: { notes: GraphicalNote[] }[] }[],
): DrawnNote[][] {
  const chords = new Map<Element, DrawnNote[]>();
  for (const entry of entries)
    for (const voiceEntry of entry.graphicalVoiceEntries)
      for (const note of voiceEntry.notes as DrawnNote[]) {
        const element = safely(() => note.getVFNoteSVG?.());
        if (!element?.isConnected || element.hasAttribute(COLORED)) continue;
        if (midiOf(note.sourceNote) === null) continue;
        chords.set(element, [...(chords.get(element) ?? []), note]);
      }
  return [...chords.values()];
}

function colorChord(
  chord: DrawnNote[],
  coloring: NoteColoring,
  signature: KeySignature,
) {
  const members = membersOf(chord);
  const first = chord[0];
  const vexNote = first?.vfnote?.[0];
  const modifiers = first && safely(() => first.getModifierSVGs?.()[0]);
  members.forEach((member, index) => {
    const written = accidentalAt(vexNote, index);
    const spelling = spellingOf(member.note.sourceNote.Pitch);
    if (!isLetter(spelling.letter)) return;
    const look = noteLook(
      coloring,
      { letter: spelling.letter, alteration: spelling.alter },
      written && ACCIDENTALS.get(written.type ?? ""),
      signature,
    );
    if (member.head) colorHead(member.head, look.head, look.outline);
    const sign =
      written &&
      modifiers &&
      accidentalPath(modifiers, vexNote, written, index);
    if (sign && look.accidentalFill) fillHoles(sign, look.accidentalFill);
  });
  safely(() => first?.getVFNoteSVG?.())?.setAttribute(COLORED, "");
}

/**
 * Pairs each note of a chord with its head, lowest first. VexFlow draws a chord's heads in one group,
 * so heads are matched to notes by height: the lowest head belongs to the lowest pitch.
 */
function membersOf(chord: DrawnNote[]): Member[] {
  const heads = [...(safely(() => chord[0]?.getNoteheadSVGs?.()) ?? [])].sort(
    (a, b) => centerY(b) - centerY(a),
  );
  return [...chord]
    .sort((a, b) => (midiOf(a.sourceNote) ?? 0) - (midiOf(b.sourceNote) ?? 0))
    .map((note, index) => ({ note, head: heads[index] }));
}

/** The accidental VexFlow placed before a chord's note, counting the chord's notes from the lowest. */
function accidentalAt(
  vexNote: VexNote | undefined,
  index: number,
): VexModifier | undefined {
  return vexNote?.modifiers?.find(
    (modifier) =>
      safely(() => modifier.getCategory?.()) === "accidentals" &&
      modifier.index === index,
  );
}

/**
 * The drawn sign of an accidental: of the shapes drawn beside the chord, the one level with its note
 * whose right edge lies nearest where VexFlow placed the accidental's.
 */
function accidentalPath(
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

/**
 * Colors a note head and its outline, keeping the head's size: the head is filled with the outline's color,
 * and a copy shrunk by the outline's width on each side is laid over it in the head's color.
 * The copy of a hollow head has a smaller hole, so the outline shows only around the outside.
 */
function colorHead(head: Element, fill: string, outline: string) {
  for (const path of head.querySelectorAll("path")) {
    path.setAttribute("fill", outline);
    const box = path.getBBox();
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const width =
      outline === PLAIN_OUTLINE ? PLAIN_OUTLINE_WIDTH : COLORED_OUTLINE_WIDTH;
    const scaleX = Math.max(0, (box.width - 2 * width) / box.width);
    const scaleY = Math.max(0, (box.height - 2 * width) / box.height);
    const inner = path.cloneNode() as SVGPathElement;
    inner.setAttribute("fill", fill);
    inner.setAttribute(
      "transform",
      `translate(${centerX} ${centerY}) scale(${scaleX} ${scaleY}) translate(${-centerX} ${-centerY})`,
    );
    path.after(inner);
  }
}

/**
 * Fills the holes of a drawn sign, such as the middle of a sharp or the bowl of a flat.
 * The fill is drawn beneath everything else in its part of the image, so that staff lines show through it.
 */
function fillHoles(sign: SVGPathElement, color: string) {
  const holes = (sign.getAttribute("d") ?? "").split(/(?=M)/).slice(1).join("");
  const layer = bottomLayerFor(sign);
  if (holes === "" || !layer) return;
  const fill = document.createElementNS(SVG_NAMESPACE, "path");
  fill.setAttribute("d", holes);
  fill.setAttribute("fill", color);
  layer.append(fill);
}

/**
 * A group drawn first within the outermost group holding an element, made when first needed.
 * That outermost group holds a line of music, or a stretch of a single line, with its staff lines drawn first.
 */
function bottomLayerFor(element: Element): Element | undefined {
  let part: Element | null = element;
  while (part?.parentElement && !(part.parentElement instanceof SVGSVGElement))
    part = part.parentElement;
  if (!part || part === element) return undefined;
  const existing = part.querySelector(":scope > g.note-color-fills");
  if (existing) return existing;
  const layer = document.createElementNS(SVG_NAMESPACE, "g");
  layer.setAttribute("class", "note-color-fills");
  part.prepend(layer);
  return layer;
}

/**
 * Fills the signs of a measure's key signature. When a signature changes, VexFlow may first draw naturals cancelling the old one;
 * the signature's own signs are the last ones drawn.
 */
function colorSignature(
  measure: { stave?: unknown },
  coloring: NoteColoring,
  signature: KeySignature,
) {
  const group = signatureGroupOf(measure);
  const count = Math.abs(signature.fifths);
  if (!group || group.hasAttribute(COLORED) || count === 0) return;
  const signs = [...group.querySelectorAll("path")].slice(-count);
  signatureFills(coloring, signature).forEach((color, index) => {
    const sign = signs[index];
    if (sign) fillHoles(sign, color);
  });
  group.setAttribute(COLORED, "");
}

/** The drawn key signature lying on a measure's staff, found by where VexFlow drew the staff. */
function signatureGroupOf(measure: { stave?: unknown }): Element | undefined {
  const stave = measure.stave as
    | {
        getX?: () => number;
        getWidth?: () => number;
        getYForLine?: (line: number) => number;
        getContext?: () => { svg?: SVGSVGElement };
      }
    | undefined;
  const left = safely(() => stave?.getX?.());
  const width = safely(() => stave?.getWidth?.());
  const top = safely(() => stave?.getYForLine?.(0));
  const bottom = safely(() => stave?.getYForLine?.(4));
  const svg = safely(() => stave?.getContext?.()?.svg);
  if ([left, width, top, bottom].includes(undefined) || !svg) return undefined;
  for (const group of svg.querySelectorAll(".vf-keysignature")) {
    const box = (group as SVGGElement).getBBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if (
      x >= (left ?? 0) &&
      x <= (left ?? 0) + (width ?? 0) &&
      y >= (top ?? 0) - 10 &&
      y <= (bottom ?? 0) + 10
    )
      return group;
  }
  return undefined;
}

function isLetter(text: string): text is Letter {
  return LETTERS.includes(text as Letter);
}

function centerY(element: Element): number {
  const box = (element as SVGGraphicsElement).getBBox();
  return box.y + box.height / 2;
}

function safely<T>(get: () => T): T | undefined {
  try {
    return get();
  } catch {
    return undefined;
  }
}
