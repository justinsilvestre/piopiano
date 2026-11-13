/**
 * The text a score file declares about itself: its titles, the people it names, its rights line,
 * and the words printed on its pages. It never includes the notes.
 */

export type Declared = Readonly<{
  workTitle: string;
  workNumber: string;
  movementTitle: string;
  movementNumber: string;
  creators: readonly Creator[];
  rights: readonly string[];
  credits: readonly Credit[];
}>;

/** A person the file names, with their role, such as "composer" or "arranger", or an empty role. */
export type Creator = Readonly<{
  role: string;
  name: string;
}>;

/**
 * A block of text printed on a page. `types` holds the roles the file states for it, such as
 * "title" or "composer". `defaultY` grows towards the top of the page.
 */
export type Credit = Readonly<{
  types: readonly string[];
  lines: readonly string[];
  fontSize: number | undefined;
  justify: string | undefined;
  defaultY: number | undefined;
  page: number;
}>;

export const none: Declared = {
  workTitle: "",
  workNumber: "",
  movementTitle: "",
  movementNumber: "",
  creators: [],
  rights: [],
  credits: [],
};
