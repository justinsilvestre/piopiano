/** Color-coding of the notes in the score: a palette of seven colors, and what the colors stand for. */
import { z } from "zod";
import type { Json } from "#core/json.ts";

/** Scale degrees count from the piece's key. Fixed do gives each letter name the same color in every key. */
export type Basis = "ScaleDegree" | "FixedDo";

/**
 * Seven `#rrggbb` colors. In scale-degree mode they are degrees 1 to 7;
 * in fixed do they are C, D, E, F, G, A, B.
 */
export type Palette = Readonly<{
  id: string;
  name: string;
  colors: readonly string[];
}>;

export type NoteColors = Readonly<{
  enabled: boolean;
  basis: Basis;
  paletteId: string;
  customPalettes: readonly Palette[];
}>;

/** What the score is drawn with. */
export type Coloring = Readonly<{ colors: readonly string[]; basis: Basis }>;

export const spectrum = {
  id: "spectrum",
  name: "Spectrum",
  colors: [
    "#d62828",
    "#f07f00",
    "#d9a400",
    "#2a9d3f",
    "#1f77d0",
    "#6a3fc8",
    "#c2378f",
  ],
} as const satisfies Palette;

export const tonicTriad = {
  id: "tonic-triad",
  name: "Tonic triad",
  colors: [
    "#c0392b",
    "#9aa3b5",
    "#d49a00",
    "#8fae8b",
    "#2471a3",
    "#ae96c6",
    "#c09090",
  ],
} as const satisfies Palette;

export const builtInPalettes = [spectrum, tonicTriad] as const;

export const default_: NoteColors = {
  enabled: false,
  basis: "ScaleDegree",
  paletteId: spectrum.id,
  customPalettes: [],
};

/** The built-in palettes followed by the user's own. */
export function allPalettes(noteColors: NoteColors): readonly Palette[] {
  return [...builtInPalettes, ...noteColors.customPalettes];
}

/** The chosen palette, or Spectrum if it no longer exists. */
export function chosenPalette(noteColors: NoteColors): Palette {
  return (
    allPalettes(noteColors).find(({ id }) => id === noteColors.paletteId) ??
    spectrum
  );
}

export function isBuiltIn(palette: Palette): boolean {
  return builtInPalettes.some(({ id }) => id === palette.id);
}

/** The colors and basis to draw with, or `undefined` when note colors are off. */
export function coloringToDraw(noteColors: NoteColors): Coloring | undefined {
  return noteColors.enabled
    ? { colors: chosenPalette(noteColors).colors, basis: noteColors.basis }
    : undefined;
}

/** Adds a custom palette that starts as a copy of `source`, and chooses it. */
export function addCustomPalette(
  noteColors: NoteColors,
  source: Palette,
): NoteColors {
  const existing = allPalettes(noteColors);
  const palette = {
    id: firstUnused(
      (n) => `custom-${n}`,
      existing.map(({ id }) => id),
    ),
    name: firstUnused(
      (n) => (n === 1 ? "Custom" : `Custom ${n}`),
      existing.map(({ name }) => name),
    ),
    colors: source.colors,
  } satisfies Palette;
  return {
    ...noteColors,
    paletteId: palette.id,
    customPalettes: [...noteColors.customPalettes, palette],
  };
}

export function renamePalette(
  noteColors: NoteColors,
  id: string,
  name: string,
): NoteColors {
  return changeCustomPalette(noteColors, id, (palette) => ({
    ...palette,
    name,
  }));
}

/** Sets one of a custom palette's seven colors, counting from 0. */
export function setPaletteColor(
  noteColors: NoteColors,
  id: string,
  index: number,
  color: string,
): NoteColors {
  return changeCustomPalette(noteColors, id, (palette) => ({
    ...palette,
    colors: palette.colors.map((old, at) => (at === index ? color : old)),
  }));
}

/** Deletes a custom palette. If it was chosen, Spectrum is chosen instead. */
export function deletePalette(noteColors: NoteColors, id: string): NoteColors {
  return {
    ...noteColors,
    paletteId: noteColors.paletteId === id ? spectrum.id : noteColors.paletteId,
    customPalettes: noteColors.customPalettes.filter(
      (palette) => palette.id !== id,
    ),
  };
}

function changeCustomPalette(
  noteColors: NoteColors,
  id: string,
  change: (palette: Palette) => Palette,
): NoteColors {
  return {
    ...noteColors,
    customPalettes: noteColors.customPalettes.map((palette) =>
      palette.id === id ? change(palette) : palette,
    ),
  };
}

/** The first of `candidate(1)`, `candidate(2)`, and so on that is not taken. */
function firstUnused(
  candidate: (n: number) => string,
  taken: readonly string[],
): string {
  let n = 1;
  while (taken.includes(candidate(n))) n += 1;
  return candidate(n);
}

export function encode(noteColors: NoteColors): Json {
  return {
    enabled: noteColors.enabled,
    basis: noteColors.basis === "FixedDo" ? "fixed do" : "scale degree",
    paletteId: noteColors.paletteId,
    customPalettes: noteColors.customPalettes.map((palette) => ({
      id: palette.id,
      name: palette.name,
      colors: [...palette.colors],
    })),
  };
}

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((color) => color.toLowerCase());

const paletteSchema = z.object({
  id: z.string(),
  name: z.string(),
  colors: z.array(colorSchema).length(7),
}) satisfies z.ZodType<Palette>;

/** A stored palette that is malformed, including one with an invalid color, is left out. */
const customPalettesSchema = z.array(z.unknown()).transform((stored) =>
  stored.flatMap((item) => {
    const result = paletteSchema.safeParse(item);
    return result.success ? [result.data] : [];
  }),
);

/** Anything missing or malformed reads as its default. */
export const schema: z.ZodType<NoteColors> = z
  .object({
    enabled: z.boolean().catch(default_.enabled),
    basis: z
      .string()
      .transform(
        (value): Basis => (value === "fixed do" ? "FixedDo" : "ScaleDegree"),
      )
      .catch(default_.basis),
    paletteId: z.string().catch(default_.paletteId),
    customPalettes: customPalettesSchema.catch([]),
  })
  .catch(() => ({ ...default_, customPalettes: [] }));
