/**
 * The explanation the analysis page shows in a popover beside the word or button that asked for it:
 * either a term of music theory or the help for the choice of which readings to highlight.
 */
import { clamp } from "#core/basics.ts";
import { entryOf, type Term } from "#state/harmonicAnalysis/glossary.ts";

export type Topic =
  | Readonly<{ kind: "Term"; term: Term }>
  | Readonly<{ kind: "ReadingsHelp" }>;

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
  if (topic.kind === "ReadingsHelp") return readingsHelp;
  const entry = entryOf(topic.term);
  return { name: entry.name, text: entry.explanation };
}

const readingsHelp = {
  name: "Ways of hearing the passage",
  text: "The same notes can often be heard more than one way. A phrase might be in C major, or it might already have moved to G major. These buttons choose which readings to highlight under the score, and the others fade. “Every reading” highlights everything the analysis has considered so far. “The most likely” highlights the one way of hearing the passage that accounts for its notes best. When a less likely reading is still in the running, it gets a button of its own, the closest runners-up first. That button shows the most likely way of hearing the passage with that reading swapped in, along with any readings that only make sense alongside it.",
};
