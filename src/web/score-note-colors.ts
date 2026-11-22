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
import { type NoteColoring, noteLook } from "#state/score/noteColoring.ts";
import { safely } from "#web/safely.ts";
import { accidentalAt, fillAccidental } from "#web/score-accidental-fills.ts";
import { COLORED } from "#web/score-color-layers.ts";
import type { Drawing, DrawnNote, VexStave } from "#web/score-drawn-note.ts";
import { type DrawnStaff, glowDrawing } from "#web/score-glow-draw.ts";
import { keySignatureOf } from "#web/score-measures.ts";
import { spellingOf } from "#web/score-notation.ts";
import {
  signatureDrawing,
  signatureFinder,
} from "#web/score-signature-fills.ts";
import { midiOf } from "#web/score-steps.ts";

const LETTERS: readonly Letter[] = ["C", "D", "E", "F", "G", "A", "B"];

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
  const drawings: (Drawing | undefined)[] = [];
  const findSignatures = signatureFinder();
  for (const row of osmd.GraphicSheet.MeasureList)
    for (const measure of row) {
      if (!measure || !isColoredStaff(measure.ParentStaff, coloring.staves))
        continue;
      const here =
        signatures.get(measure.parentSourceMeasure)?.[
          osmd.Sheet.Staves.indexOf(measure.ParentStaff)
        ] ?? KeySignatureModule.none;
      const stave = (measure as { stave?: VexStave }).stave;
      const staff = drawnStaffOf(stave);
      for (const chord of chordsOf(measure.staffEntries))
        drawings.push(
          chordDrawing(chord, { coloring, signature: here, staff }),
        );
      drawings.push(signatureDrawing(stave, coloring, here, findSignatures));
    }
  for (const draw of drawings) draw?.();
}

/** What coloring a chord depends on besides the chord itself. */
type ChordContext = Readonly<{
  coloring: NoteColoring;
  signature: KeySignature;
  staff: DrawnStaff | undefined;
}>;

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

/** The heights of a stave's five lines and the box from its top line to its bottom one. */
function drawnStaffOf(stave: VexStave | undefined): DrawnStaff | undefined {
  const lines = [0, 1, 2, 3, 4].map((line) =>
    safely(() => stave?.getYForLine?.(line)),
  );
  const left = safely(() => stave?.getX?.());
  const width = safely(() => stave?.getWidth?.());
  if (left === undefined || width === undefined) return undefined;
  if (!lines.every((line) => typeof line === "number")) return undefined;
  const ys = lines as number[];
  return {
    lines: ys,
    extent: {
      left,
      right: left + width,
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    },
  };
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

/** Measures a chord and prepares the coloring of its notes, marking it colored. */
function chordDrawing(chord: DrawnNote[], context: ChordContext): Drawing {
  const first = chord[0];
  const vexNote = first?.vfnote?.[0];
  const modifiers = first && safely(() => first.getModifierSVGs?.()[0]);
  const drawings = membersOf(chord).flatMap((member, index) => {
    const accidental = accidentalAt(vexNote, modifiers, index);
    const spelling = spellingOf(member.note.sourceNote.Pitch);
    if (!isLetter(spelling.letter)) return [];
    const look = noteLook(
      context.coloring,
      { letter: spelling.letter, alteration: spelling.alter },
      accidental?.kind,
      context.signature,
    );
    const fill = look.accidentalFill;
    return [
      member.head && context.staff
        ? glowDrawing(member.head, look, context.staff)
        : undefined,
      accidental && fill ? () => fillAccidental(accidental, fill) : undefined,
    ];
  });
  const element = safely(() => first?.getVFNoteSVG?.());
  return () => {
    for (const draw of drawings) draw?.();
    element?.setAttribute(COLORED, "");
  };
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

function isLetter(text: string): text is Letter {
  return LETTERS.includes(text as Letter);
}

function centerY(element: Element): number {
  const box = (element as SVGGraphicsElement).getBBox();
  return box.y + box.height / 2;
}
