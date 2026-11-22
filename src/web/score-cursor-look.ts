/** How the cursor over the score is colored: its color, and how opaque it is, from 0 to 1. */
export type CursorLook = Readonly<{ color: string; alpha: number }>;

const BLUE = "#2f6fcf";
const RED = "#d13c3c";
/** A fainter, grayer blue, which leaves the colors of the notes under it as they are. */
const FAINT_BLUE = "#5078cd";
const COLORS: Record<string, string> = {
  idle: BLUE,
  waiting: BLUE,
  playing: BLUE,
  wrong: RED,
};

/** The look of the cursor in a state such as `waiting` or `wrong`, over a score with or without note colors. */
export function cursorLookOf(
  state: string,
  hasNoteColors: boolean,
): CursorLook {
  const color = COLORS[state] ?? BLUE;
  if (hasNoteColors && color === BLUE)
    return { color: FAINT_BLUE, alpha: 0.17 };
  return { color, alpha: 0.5 };
}
