/** General rules about embellishing tones. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein, kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const embellishmentRules: readonly GeneralRule[] = [
  {
    id: "passing-tone-most-common",
    statement:
      "The passing tone is the most common embellishing tone, and the neighbor tone and the suspension are also common.",
    citation: burstein(129),
    patternIds: ["passing-tone", "neighbor-tone", "suspension"],
    kind: "Frequency",
  },
  {
    id: "other-embellishments-rarer",
    statement:
      "Incomplete neighbor tones are found less often, and anticipations and retardations more rarely still.",
    citation: burstein(133),
    patternIds: ["incomplete-neighbor-tone", "anticipation", "retardation"],
    kind: "Frequency",
  },
  {
    id: "leaping-embellishments-noticeable",
    statement:
      "Most embellishing tones move by step or by common tone. Those that involve a leap are not rare, but they stand out more.",
    citation: kostka(205),
    patternIds: ["incomplete-neighbor-tone", "anticipation"],
    kind: "Frequency",
  },
  {
    id: "suspension-on-strong-beat",
    statement:
      "Suspensions almost always fall on a strong beat or a strong part of a beat, and their preparation and resolution are almost always chord tones.",
    citation: kostka(195),
    patternIds: ["suspension"],
    kind: "Placement",
  },
  {
    id: "suspension-resolution-not-sounding",
    statement:
      "Except in a suspension a ninth above the bass, the note a suspension resolves to does not sound elsewhere in the texture while the suspension holds.",
    citation: kostka(196),
    patternIds: ["suspension"],
    kind: "CoOccurrence",
  },
  {
    id: "retardation-at-cadences",
    statement:
      "Retardations are especially common at cadences in the Classical style, alongside suspensions, and there they usually take the seventh degree up to the tonic.",
    citation: kostka(198),
    patternIds: ["retardation", "authentic-cadence"],
    kind: "Placement",
  },
  {
    id: "appoggiatura-shape",
    statement:
      "An incomplete neighbor approached by leap is, as a very general rule, accented, reached by a rising leap, and left by a falling step.",
    citation: kostka(205),
    patternIds: ["incomplete-neighbor-tone"],
    kind: "Placement",
  },
  {
    id: "escape-tone-shape",
    statement:
      "An incomplete neighbor approached by step is usually shorter than a beat, unaccented, and within the key, and often decorates the second degree falling to the tonic at a cadence.",
    citation: kostka(207),
    patternIds: ["incomplete-neighbor-tone"],
    kind: "Placement",
  },
  {
    id: "anticipation-by-step",
    statement: "Most anticipations are approached by step.",
    citation: kostka(209),
    patternIds: ["anticipation"],
    kind: "Frequency",
  },
  {
    id: "dissonance-unaccented-in-two-parts",
    statement:
      "In strict two-part counterpoint, a dissonant passing or neighbor tone falls on the weaker half of the measure, and the perfect fourth counts as a dissonance.",
    citation: burstein(142),
    patternIds: ["passing-tone", "neighbor-tone"],
    kind: "Style",
  },
];
