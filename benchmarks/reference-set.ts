/**
 * The pieces the engine is measured on, each with its kind, where its score is, and where each expert's analysis of it is.
 * Paths are relative to one of four roots: the When in Rome `Corpus` folder, the folder of TAVERN scores converted to MusicXML,
 * the folder of DCML's Beethoven scores converted to MusicXML, and this folder's `reference-scores`.
 */
import path from "node:path";
import type { PianoParts } from "#web/piano-staves.ts";

/**
 * Every part of a reference score is read as the piano's. The pieces are keyboard music throughout,
 * and some scores write each hand, or each player of a piece for four hands, as a part of its own.
 */
export const REFERENCE_PIANO_PARTS = "EveryPart" satisfies PianoParts;

export type Kind =
  | "Mozart sonata movements"
  | "Beethoven sonata movements"
  | "Variation themes"
  | "Bach preludes, one expert"
  | "Chopin prelude, one expert";

export type Root = "Corpus" | "Tavern" | "Beethoven" | "Local";

/**
 * An expert's analysis: a short name for the expert, used to total each expert's figures over a kind, and its file beside the score.
 * `marksPhraseEnds` says that the analysis writes "||" after the last label of each phrase, as the TAVERN encoders do.
 */
export type Expert = Readonly<{
  name: string;
  file: string;
  marksPhraseEnds?: boolean;
}>;

/**
 * A piece of the set. `folder` is the piece's folder under both of its roots. `ends` says whether the piece is analysed to its end,
 * or to the end of its theme, as the "Form:" lines of its first analysis mark it. `isCore` puts it in the quick `core` set,
 * and `isHeldOut` keeps it out of both other sets for the `held-out` set.
 */
export type ReferencePiece = Readonly<{
  name: string;
  kind: Kind;
  folder: string;
  score: Readonly<{ root: Root; file: string }>;
  analyses: Readonly<{ root: Root; experts: readonly Expert[] }>;
  ends: "Piece" | "Theme";
  isCore: boolean;
  isHeldOut: boolean;
}>;

/**
 * `core` is measured on every change, and `full` at the end of each stage of work. `held-out` is measured only at the end of a stage,
 * and only its totals are read, so that it shows whether a change helps music it was not shaped on.
 * Its totals are read as the change over a stage, beside the change in `core` and `full`, never as levels,
 * since most held-out pieces were measured in `core` or `full` before they were held out.
 */
export type SetName = "core" | "full" | "held-out";

/** The pieces of the set, in the order they are declared. */
export function piecesOf(set: SetName): readonly ReferencePiece[] {
  return REFERENCE_SET.filter((piece) =>
    set === "held-out"
      ? piece.isHeldOut
      : !piece.isHeldOut && (set === "full" || piece.isCore),
  );
}

/** The name a piece's extraction is kept under: its folder for a score in this folder's `reference-scores`, and its root and folder otherwise. */
export function extractionNameOf(piece: ReferencePiece): string {
  return piece.score.root === "Local"
    ? piece.folder
    : `${piece.score.root} ${piece.folder}`.replaceAll(/[^\w.-]+/g, "_");
}

/** The piece's score and its experts' analyses, given where each root is. */
export function pathsOf(
  piece: ReferencePiece,
  roots: Readonly<Record<Root, string>>,
) {
  const inRoot = (root: Root, file: string) =>
    path.join(roots[root], piece.folder, file);
  return {
    score: inRoot(piece.score.root, piece.score.file),
    analyses: piece.analyses.experts.map((each) =>
      inRoot(piece.analyses.root, each.file),
    ),
  };
}

/**
 * The 49 Mozart movements whose two independent analyses the analyst benchmark finds aligned and that have a score in the corpus.
 * The first six are in the core set: of the first movements, of the slow movements, and of the finales, the two with the fewest events
 * in written order (K282/1 605 and K283/1 986; K330/2 467 and K280/2 526; K545/3 478 and K282/3 623). The minuets of K282 and K331,
 * which stand second, are not counted as slow movements.
 */
const MOZART_MOVEMENTS = [
  ...["K282/1", "K283/1", "K330/2", "K280/2", "K545/3", "K282/3"],
  ...["K279/1", "K279/2", "K279/3", "K280/1", "K280/3", "K281/1", "K281/2"],
  ...["K282/2", "K283/2", "K283/3", "K284/1", "K284/2", "K309/1", "K309/2"],
  ...["K309/3", "K310/1", "K310/2", "K310/3", "K311/1", "K311/2", "K311/3"],
  ...["K330/1", "K330/3", "K331/1", "K331/2", "K331/3", "K332/1", "K332/2"],
  ...["K332/3", "K333/1", "K333/2", "K333/3", "K457/1", "K457/2", "K457/3"],
  ...["K545/1", "K545/2", "K570/1", "K570/2", "K570/3", "K576/1", "K576/2"],
  "K576/3",
];
const MOZART_CORE = 6;

/**
 * Whole sonatas held out: of the movements outside the core set, those of the five sonatas that no working note or engine comment had named
 * when they were chosen on 2026-11-18, a third of the 43.
 */
const MOZART_HELD_OUT_SONATAS = ["K279", "K281", "K331", "K333", "K576"];
const isHeldOutMovement = (movement: string) =>
  MOZART_HELD_OUT_SONATAS.includes(movement.split("/")[0] ?? "");

/**
 * The 35 Beethoven movements with two independent analyses that the analyst benchmark finds aligned, all held out, by the pair of experts compared.
 * Where three experts' analyses are aligned, DCML and DT are compared, as for Mozart. BPS is the dataset of Tsung-Ping Chen and Li Su.
 */
const BEETHOVEN_MOVEMENTS_BY_EXPERTS: readonly Readonly<{
  experts: readonly Expert[];
  movements: readonly string[];
}>[] = [
  {
    experts: [
      { name: "DCML", file: "analysis_DCML.txt" },
      { name: "DT", file: "analysis_DT.txt" },
    ],
    movements: [
      ...["Op002_No1/1", "Op002_No1/2", "Op002_No1/3", "Op002_No1/4"],
      ...["Op031_No1/2", "Op031_No1/3", "Op031_No2/1", "Op031_No2/2"],
      ...["Op031_No2/3", "Op031_No3/1", "Op031_No3/2", "Op031_No3/3"],
      ...["Op031_No3/4", "Op049_No1/1", "Op049_No1/2", "Op049_No2/1"],
      ...["Op049_No2/2", "Op053/1", "Op053/2"],
    ],
  },
  {
    experts: [
      { name: "DCML", file: "analysis_DCML.txt" },
      { name: "BPS", file: "analysis.txt" },
    ],
    movements: [
      ...["Op002_No2/1", "Op002_No3/1", "Op010_No2/1", "Op010_No3/1"],
      ...["Op014_No1/1", "Op014_No2/1", "Op031_No1/1"],
      ...["Op057(Appassionata)/1", "Op110/1"],
    ],
  },
  {
    experts: [
      { name: "DCML", file: "analysis_DCML.txt" },
      { name: "BPS", file: "analysis_BPS.txt" },
    ],
    movements: ["Op010_No1/1", "Op013(Pathetique)/1", "Op078/1"],
  },
  {
    experts: [
      { name: "DT", file: "analysis_DT.txt" },
      { name: "BPS", file: "analysis.txt" },
    ],
    movements: ["Op027_No2(Moonlight)/1", "Op028(Pastorale)/1"],
  },
  {
    experts: [
      { name: "DT", file: "analysis_DT.txt" },
      { name: "BPS", file: "analysis_BPS.txt" },
    ],
    movements: ["Op026/1", "Op027_No1/1"],
  },
];

/** The 27 sets of variations that the TAVERN project's two encoders analysed. */
const VARIATION_SETS = [
  ...["Op34", "Op76", "WoO_63", "WoO_64", "WoO_65", "WoO_66", "WoO_68"],
  ...["WoO_69", "WoO_70", "WoO_71", "WoO_72", "WoO_73", "WoO_75", "WoO_76"],
  ...["WoO_77", "WoO_78", "WoO_80"],
].map((set) => `Beethoven,_Ludwig_van/_/${set}`);
const MOZART_VARIATION_SETS = [
  ...["K025", "K179", "K265", "K353", "K354", "K398", "K455", "K501"],
  ...["K573", "K613"],
].map((set) => `Mozart,_Wolfgang_Amadeus/_/${set}`);

/**
 * Sets held out, chosen on 2026-11-20 as those that the working notes had named at a place least often, before the phrase rules were redesigned.
 * Beethoven's Op. 34 was first among them and was returned to the measured sets on 2026-11-21,
 * since the notes name places in it dozens of times (it had been studied).
 * They are to be measured whole, theme and variations.
 * That needs the measures of each score aligned with those of its analyses across changes of time signature, which is not built yet,
 * so until it is, they are measured to the end of their theme, like the sets in sample, and their totals cover the themes only.
 * WoO 63's first analysis does not mark where its theme ends, so it is left out until then.
 */
const HELD_OUT_VARIATION_SETS = [
  "Op76",
  "WoO_63",
  "WoO_78",
  "WoO_80",
  "K025",
  "K573",
];
const isHeldOutSet = (set: string) =>
  HELD_OUT_VARIATION_SETS.includes(set.split("/").at(-1) ?? "");

/** Preludes held out, chosen on 2026-11-20 as the five that no working note had named. */
const HELD_OUT_PRELUDES = [3, 4, 7, 10, 24];

const GOTHAM: readonly Expert[] = [{ name: "Gotham", file: "analysis.txt" }];

const REFERENCE_SET: readonly ReferencePiece[] = [
  ...MOZART_MOVEMENTS.map((movement, index) => ({
    name: `Mozart ${movement}`,
    kind: "Mozart sonata movements" as const,
    folder: `Piano_Sonatas/Mozart,_Wolfgang_Amadeus/${movement}`,
    score: { root: "Corpus" as const, file: "score.mxl" },
    analyses: {
      root: "Corpus" as const,
      experts: [
        { name: "DCML", file: "analysis.txt" },
        { name: "DT", file: "analysis_DT.txt" },
      ],
    },
    ends: "Piece" as const,
    isCore: index < MOZART_CORE,
    isHeldOut: isHeldOutMovement(movement),
  })),
  ...BEETHOVEN_MOVEMENTS_BY_EXPERTS.flatMap(({ experts, movements }) =>
    movements.map((movement) => ({
      name: `Beethoven ${movement}`,
      kind: "Beethoven sonata movements" as const,
      folder: `Piano_Sonatas/Beethoven,_Ludwig_van/${movement}`,
      score: { root: "Beethoven" as const, file: "score.mxl" },
      analyses: { root: "Corpus" as const, experts },
      ends: "Piece" as const,
      isCore: false,
      isHeldOut: true,
    })),
  ),
  ...[...VARIATION_SETS, ...MOZART_VARIATION_SETS].map((set) => ({
    name: `${set.split(",")[0]} ${set.split("/").at(-1)} theme`,
    kind: "Variation themes" as const,
    folder: `Variations_and_Grounds/${set}`,
    score: { root: "Tavern" as const, file: "score.musicxml" },
    analyses: {
      root: "Corpus" as const,
      experts: [
        { name: "TAVERN a", file: "analysis.txt", marksPhraseEnds: true },
        { name: "TAVERN b", file: "analysis_B.txt", marksPhraseEnds: true },
      ],
    },
    ends: "Theme" as const,
    isCore: true,
    isHeldOut: isHeldOutSet(set),
  })),
  {
    name: "Chopin Op. 28 No. 20",
    kind: "Chopin prelude, one expert",
    folder: "chopin-op28-20",
    score: { root: "Local", file: "score.mxl" },
    analyses: { root: "Local", experts: GOTHAM },
    ends: "Piece",
    isCore: true,
    isHeldOut: false,
  },
  ...Array.from({ length: 24 }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return {
      name: `Bach WTC I prelude ${number}`,
      kind: "Bach preludes, one expert" as const,
      folder: `bach-wtc1-prelude-${number}`,
      score: { root: "Local" as const, file: "score.mxl" },
      analyses: { root: "Local" as const, experts: GOTHAM },
      ends: "Piece" as const,
      isCore: index === 0,
      isHeldOut: HELD_OUT_PRELUDES.includes(index + 1),
    };
  }),
];
