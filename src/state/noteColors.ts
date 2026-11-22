/** Color-coding of the notes in the score: palettes of seven colors, each saying what its colors stand for. */
import { z } from "zod";
import type { Json } from "#core/json.ts";

/** Scale degrees count from the piece's key. Fixed do gives each letter name the same color in every key. */
export type Basis = "ScaleDegree" | "FixedDo";

/**
 * Seven `#rrggbb` colors. By scale degree they are degrees 1 to 7;
 * with fixed do they are C, D, E, F, G, A, B.
 */
export type Palette = Readonly<{
  id: string;
  name: string;
  basis: Basis;
  colors: readonly string[];
}>;

/** Which staves of a piano score are colored. */
export type Staves = "BothStaves" | "UpperStaff" | "LowerStaff";

/** `builtInBases` holds the basis the user chose for a built-in palette, by its id, where it differs from the one it comes with. */
export type NoteColors = Readonly<{
  enabled: boolean;
  staves: Staves;
  paletteId: string;
  builtInBases: Readonly<Record<string, Basis>>;
  customPalettes: readonly Palette[];
}>;

/** What the score is drawn with. */
export type Coloring = Readonly<{
  colors: readonly string[];
  basis: Basis;
  staves: Staves;
}>;

/**
 * Colors in rainbow order, spaced around the color wheel by the steps of the major scale,
 * so that the notes a half step apart (mi and fa, ti and do) are closer in color than those a whole step apart.
 */
export const spectrum = {
  id: "spectrum",
  name: "Spectrum",
  basis: "ScaleDegree",
  colors: [
    "#fe100d",
    "#ffc90e",
    "#0ad05c",
    "#0bc6ac",
    "#0589c7",
    "#943cfa",
    "#fe288f",
  ],
} as const satisfies Palette;

export const tonicTriad = {
  id: "tonic-triad",
  name: "Tonic triad",
  basis: "ScaleDegree",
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

export const bright = {
  id: "bright",
  name: "Bright",
  basis: "FixedDo",
  colors: [
    "#006bbd",
    "#ffdd00",
    "#1ba300",
    "#34eabc",
    "#a37fe6",
    "#f40101",
    "#bd7800",
  ],
} as const satisfies Palette;

export const builtInPalettes = [spectrum, tonicTriad, bright] as const;

export const default_: NoteColors = {
  enabled: false,
  staves: "BothStaves",
  paletteId: spectrum.id,
  builtInBases: {},
  customPalettes: [],
};

/** The built-in palettes, each with the basis the user chose for it, followed by the user's own. */
export function allPalettes(noteColors: NoteColors): readonly Palette[] {
  return [
    ...builtInPalettes.map((palette) => ({
      ...palette,
      basis: noteColors.builtInBases[palette.id] ?? palette.basis,
    })),
    ...noteColors.customPalettes,
  ];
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
    ? {
        colors: chosenPalette(noteColors).colors,
        basis: chosenPalette(noteColors).basis,
        staves: noteColors.staves,
      }
    : undefined;
}

/** Adds a custom palette that starts with the colors of `source`, counted with fixed do, and chooses it. */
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
    basis: "FixedDo",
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

/** Sets whether a palette's colors stand for scale degrees or letter names. */
export function setPaletteBasis(
  noteColors: NoteColors,
  id: string,
  basis: Basis,
): NoteColors {
  const builtIn = builtInPalettes.find((palette) => palette.id === id);
  if (builtIn === undefined)
    return changeCustomPalette(noteColors, id, (palette) => ({
      ...palette,
      basis,
    }));
  const { [id]: _, ...others } = noteColors.builtInBases;
  return {
    ...noteColors,
    builtInBases: basis === builtIn.basis ? others : { ...others, [id]: basis },
  };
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
    staves: encodeStaves(noteColors.staves),
    paletteId: noteColors.paletteId,
    builtInBases: Object.fromEntries(
      Object.entries(noteColors.builtInBases).map(([id, basis]) => [
        id,
        encodeBasis(basis),
      ]),
    ),
    customPalettes: noteColors.customPalettes.map((palette) => ({
      id: palette.id,
      name: palette.name,
      basis: encodeBasis(palette.basis),
      colors: [...palette.colors],
    })),
  };
}

function encodeStaves(staves: Staves): string {
  switch (staves) {
    case "BothStaves":
      return "both";
    case "UpperStaff":
      return "upper";
    case "LowerStaff":
      return "lower";
  }
}

const stavesSchema = z.string().transform((value): Staves => {
  if (value === "upper") return "UpperStaff";
  if (value === "lower") return "LowerStaff";
  return "BothStaves";
});

function encodeBasis(basis: Basis): string {
  return basis === "FixedDo" ? "fixed do" : "scale degree";
}

const basisSchema = z
  .string()
  .transform(
    (value): Basis => (value === "fixed do" ? "FixedDo" : "ScaleDegree"),
  );

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((color) => color.toLowerCase());

/** A palette stored before palettes had a basis of their own has none: it takes the one stored for all palettes then. */
const storedPaletteSchema = z.object({
  id: z.string(),
  name: z.string(),
  basis: basisSchema.optional(),
  colors: z.array(colorSchema).length(7),
});

/**
 * Anything missing or malformed reads as its default, and a stored palette that is malformed, including one with an invalid color, is left out.
 * Settings stored before palettes had a basis of their own hold one basis for all of them.
 */
export const schema: z.ZodType<NoteColors> = z
  .object({
    enabled: z.boolean().catch(default_.enabled),
    staves: stavesSchema.catch(default_.staves),
    basis: basisSchema.catch("ScaleDegree"),
    paletteId: z.string().catch(default_.paletteId),
    builtInBases: z.record(z.string(), basisSchema).catch({}),
    customPalettes: z.array(z.unknown()).catch([]),
  })
  .transform(
    ({
      enabled,
      staves,
      basis,
      paletteId,
      builtInBases,
      customPalettes,
    }): NoteColors => ({
      enabled,
      staves,
      paletteId,
      builtInBases,
      customPalettes: customPalettes.flatMap((stored) => {
        const result = storedPaletteSchema.safeParse(stored);
        return result.success
          ? [{ ...result.data, basis: result.data.basis ?? basis }]
          : [];
      }),
    }),
  )
  .catch(() => ({ ...default_, customPalettes: [] }));
