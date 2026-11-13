/** The state of Home, shared by its update and its views. */
import * as OwnPieces from "#state/page/ownPieces.ts";

/** `own` holds the state of the actions on the user's own pieces, and `pages` how many pages of the pieces list are shown. */
export type Model = Readonly<{
  own: OwnPieces.Model;
  openMenu: Menu | undefined;
  pages: number;
}>;

/** The menus in Home's headings: the one choosing the pieces list, and the one choosing the grade of the suggestions. */
export type Menu = "ListMenu" | "GradeMenu";

export const init: Model = {
  own: OwnPieces.init,
  openMenu: undefined,
  pages: 1,
};
