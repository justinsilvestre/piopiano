/** The explanation of a term of music theory that the analysis page shows in a popover beside the word that asked for it. */
import { clamp } from "#core/basics.ts";
import { entryOf, type Term } from "#state/harmonicAnalysis/glossary.ts";

export type Topic = Readonly<{ kind: "Term"; term: Term }>;

/** A rectangle on the screen, in pixels from the viewport's top left corner. */
export type Rect = Readonly<{
  left: number;
  top: number;
  right: number;
  bottom: number;
}>;

export type Viewport = Readonly<{ width: number; height: number }>;

/** What is explained, and where on the screen the element that asked for it was when it was chosen. */
export type Explanation = Readonly<{
  topic: Topic;
  anchor: Rect;
  viewport: Viewport;
}>;

/** Where the popover goes: below its anchor with its top edge given, or above it with its bottom edge given, in pixels from the viewport's edges. */
export type Placement = Readonly<
  { left: number; width: number; maxHeight: number } & (
    | { kind: "Below"; top: number }
    | { kind: "Above"; bottom: number }
  )
>;

const widest = 340;
const margin = 8;
const gap = 6;

/** Places the popover on the side of its anchor with more room, keeping it inside the viewport. */
export function placementOf({ anchor, viewport }: Explanation): Placement {
  const width = Math.min(widest, viewport.width - 2 * margin);
  const left = clamp(margin, viewport.width - margin - width, anchor.left);
  const roomBelow = viewport.height - anchor.bottom - gap - margin;
  const roomAbove = anchor.top - gap - margin;
  return roomBelow >= roomAbove
    ? {
        kind: "Below",
        left,
        width,
        maxHeight: roomBelow,
        top: anchor.bottom + gap,
      }
    : {
        kind: "Above",
        left,
        width,
        maxHeight: roomAbove,
        bottom: viewport.height - anchor.top + gap,
      };
}

/** The heading and the text of an explanation. */
export function wordingOf(
  topic: Topic,
): Readonly<{ name: string; text: string }> {
  const entry = entryOf(topic.term);
  return { name: entry.name, text: entry.explanation };
}
