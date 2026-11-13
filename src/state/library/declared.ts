/**
 * The text a score file declares about itself: its titles, the people it names, its rights line,
 * and the words printed on its pages. It never includes the notes.
 */
import * as D from "#core/decode.ts";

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

export const decoder: D.Decoder<Declared> = D.combine<Declared>({
  workTitle: D.field("workTitle", D.string),
  workNumber: D.field("workNumber", D.string),
  movementTitle: D.field("movementTitle", D.string),
  movementNumber: D.field("movementNumber", D.string),
  creators: D.field("creators", D.list(creatorDecoder())),
  rights: D.field("rights", D.list(D.string)),
  credits: D.field("credits", D.list(creditDecoder())),
});

function creatorDecoder(): D.Decoder<Creator> {
  return D.combine<Creator>({
    role: D.field("type", D.string),
    name: D.field("text", D.string),
  });
}

function creditDecoder(): D.Decoder<Credit> {
  return D.combine<Credit>({
    types: D.field("types", D.list(D.string)),
    lines: D.field("lines", D.list(D.string)),
    fontSize: D.field("fontSize", D.nullable(D.float)),
    justify: D.field("justify", D.nullable(D.string)),
    defaultY: D.field("defaultY", D.nullable(D.float)),
    page: D.field("page", D.int),
  });
}
