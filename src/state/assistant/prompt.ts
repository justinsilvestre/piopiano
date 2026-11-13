/**
 * What the app asks the assistant about a piece: instructions, the text the file declares about
 * itself, and the shape the reply must have. The notes are never part of it.
 */
import type { Json } from "#core/json.ts";
import type { Creator, Declared } from "#state/library/declared.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";

export type Prompt = Readonly<{
  system: string;
  user: string;
}>;

export function forPiece(fileName: string, declared: Declared): Prompt {
  return { system: instructions, user: describePiece(fileName, declared) };
}

/** Lists the file name and each declared detail on a line of its own. */
function describePiece(fileName: string, declared: Declared): string {
  const field = (name: string, value: string): string[] =>
    value === "" ? [] : [`- ${name}: ${value}`];

  const creator = ({ role, name }: Creator) =>
    `- creator (${role === "" ? "no role" : role}): ${name}`;

  const printed = declared.credits.flatMap((credit) => credit.lines);

  const declaredLines = [
    ...field("work-number", declared.workNumber),
    ...field("work-title", declared.workTitle),
    ...field("movement-number", declared.movementNumber),
    ...field("movement-title", declared.movementTitle),
    ...declared.rights.flatMap((line) => field("rights", line)),
    ...declared.creators.map(creator),
    ...field("printed on the page", printed.join(" | ")),
  ];

  return [
    `File name: ${fileName}`,
    "Declared by the file:",
    ...(declaredLines.length === 0 ? ["- nothing"] : declaredLines),
  ].join("\n");
}

const instructions = [
  "You fill in details about a piano score for the library of a practice app.",
  "You see only text the file declares about itself, plus its file name. Never the notes.",
  "",
  "Fields:",
  '- title: the name of the piece as a musician would write it. Keep catalogue and movement numbers (Op., BWV, K., No.). If the file declares no title, take it from the file name, cleaned of noise such as extensions, underscores, "easy", "v2", "final" and the composer\'s name. If the file name is meaningless (for example "score" or "untitled"), null.',
  '- composer: the full name of the composer, written "Given Family" (for example "Frédéric Chopin", "Johann Sebastian Bach"). Expand initials or a bare surname only when the file names a famous composer and you are certain who is meant.',
  '- arranger: only a person the file credits with an arrangement ("arr.", "arranged by", "transcribed by", an arranger creator).',
  `- genre: one of ${Genre.all.map(Genre.label).join(", ")}, or null.`,
  "- period: for Classical pieces only, one of Baroque (to 1750), Classical (1750 to 1820), Romantic (1820 to 1900), Modern (after 1900); otherwise null.",
  "",
  "For every field give a source:",
  '- "file": the declared text says it.',
  '- "file name": the file name says it.',
  '- "known work": you recognise the piece itself, and are certain of the answer.',
  "",
  "Rules against guessing:",
  '- Never make up a composer. Give one only when (a) the file declares it, (b) the file name names it, or (c) the piece is a famous work whose composer you are certain of. Otherwise null. Folk songs, traditional tunes and hymn tunes with no named composer get null. Do not pick a famous composer just because the title or form is generic (a "Prelude in E minor" or "Fugue in G minor" has many composers).',
  '- Placeholder text such as "Composer", "Composer / arranger", "Untitled score", "Subtitle" means nothing was declared. Ignore it, and use the file name and your knowledge of the piece instead.',
  "- The owner named in the rights line, or the software that exported the file, is not the composer or arranger.",
  '- A name under the wrong role (for example the composer\'s name as "arranger" or "lyricist") is the composer when the title or file name shows it is a classical or well-known piece by that person. Then put it in composer, and leave arranger null.',
  "- Keep names as the file gives them if the person is not famous: never add a first name or initials that the file does not give.",
  "- genre and period may be inferred from the composer and title. Leave them null only when you cannot tell. period is null for anything that is not Classical.",
  "- When a field is unsupported, set value and source to null. A null is far better than a wrong answer.",
].join("\n");

/** The JSON schema the reply must follow: each detail is a value or null, with where it came from. */
export const schema = (() => {
  const nullableEnum = (values: readonly string[]): Json => ({
    enum: [...values, null],
  });

  const detail = (value: Json): Json => ({
    type: "object",
    properties: {
      value,
      source: nullableEnum(["file", "file name", "known work"]),
    },
    required: ["value", "source"],
  });

  const text: Json = { type: ["string", "null"] };

  const details = [
    ["title", detail(text)],
    ["composer", detail(text)],
    ["arranger", detail(text)],
    ["genre", detail(nullableEnum(Genre.all.map(Genre.label)))],
    ["period", detail(nullableEnum(Period.all.map(Period.label)))],
  ] as const;

  return {
    type: "object",
    properties: Object.fromEntries(details),
    required: details.map(([name]) => name),
  } satisfies Json;
})();
