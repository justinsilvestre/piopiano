import type { GraphicalNote } from "opensheetmusicdisplay";

/** The parts of a VexFlow note that coloring reads. They are not part of OSMD's documented API, so every use is guarded. */
export type DrawnNote = GraphicalNote & {
  vfnote?: [VexNote, ...unknown[]];
  getVFNoteSVG?: () => Element | undefined;
  getNoteheadSVGs?: () => Element[];
  getModifierSVGs?: () => Element[];
};

export type VexNote = {
  modifiers?: VexModifier[];
  getYs?: () => number[];
  getModifierStartXY?: (position: number, index: number) => { x: number };
};

export type VexModifier = {
  getCategory?: () => string;
  type?: string;
  index?: number;
  x_shift?: number;
};

/** The parts of a VexFlow stave that coloring reads, guarded like those of a note. */
export type VexStave = {
  getX?: () => number;
  getWidth?: () => number;
  getYForLine?: (line: number) => number;
  getContext?: () => { svg?: SVGSVGElement };
};

/**
 * A change to the drawing, prepared after measuring what it depends on and made once everything has been measured,
 * so that the browser lays the image out once rather than after every change.
 */
export type Drawing = () => void;
