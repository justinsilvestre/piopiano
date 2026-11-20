/**
 * Where two experts share a chord and the engine drops it, never offers it, or offers it without preferring it in hindsight,
 * how the chord the engine prefers there relates to theirs (see `chord-relation.ts`), at the time and in hindsight, by kind of piece.
 * It reads the engine's saved output of a benchmark run (`run-analysis-agreement.ts --save`) and never runs the engine,
 * one piece at a time. The partings are counted as the agreement benchmark counts them; pieces it leaves out as misaligned are left out here too.
 *
 * Usage: node benchmarks/run-chord-relations.ts <corpus folder> [--set core|full] [--tavern folder] [--beethoven folder] [--scores folder] [--extracted folder] [--saved folder]
 *
 * The folders default as in `run-analysis-agreement.ts`; `--extracted` is where that run kept the scores' extractions,
 * this checkout's `benchmarks/reference-scores/.extracted` unless given. The tables are printed as Markdown.
 */
import fs from "node:fs";
import path from "node:path";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  extractedMeasures,
  extractedSteps,
} from "../scripts/extracted-score.ts";
import { type Parting, partingOf } from "./agreed-partings.ts";
import {
  type AgreedStretch,
  agreedStretchesOfLabels,
  agreedStretchesOfSpans,
} from "./agreed-readings.ts";
import { correctedAnalysis } from "./analysis-errata.ts";
import { comparedSpansOf } from "./analyst-comparison.ts";
import { CHORD_RELATIONS, chordRelationOf } from "./chord-relation.ts";
import { expertTimelineOf } from "./expert-timeline.ts";
import { alignmentOf, isClearlyAligned } from "./label-fit.ts";
import { type PreparedPiece, preparedPiece } from "./piece-agreement.ts";
import { placeLabels } from "./place-labels.ts";
import { type ReadingAt, readingAt, standingOf } from "./reading-standing.ts";
import {
  pathsOf,
  piecesOf,
  type ReferencePiece,
  type SetName,
} from "./reference-set.ts";
import { fileNameOf, loadedPiece } from "./saved-engine-output.ts";
import { stretchesOf } from "./time-agreement.ts";

const root = path.join(import.meta.dirname, "..");
const MOMENTS = ["At the time", "In hindsight"] as const;
const PARTINGS = ["Dropped", "NeverOffered", "NotPreferred"] as const;
const TOLERANCE = 1e-9;

/** Whole notes and places, a place being an unbroken stretch with one parting and one relation, keyed by kind, moment, parting and relation. */
type Tally = Map<string, { time: number; places: number }>;

function main(options: ReturnType<typeof optionsOf>) {
  if (options.set === "held-out")
    throw new Error("The held-out set is read only through its totals.");
  const tally: Tally = new Map();
  for (const piece of piecesOf(options.set)) {
    const saved = path.join(options.saved, `${fileNameOf(piece.name)}.json`);
    if (!fs.existsSync(saved)) continue;
    const prepared = preparedOf(piece, options);
    if (prepared === undefined) continue;
    const snapshots = loadedPiece(options.saved, piece.name);
    if (snapshots.length !== prepared.passage.steps.length)
      throw new Error(
        `${piece.name}: the saved output does not fit the passage`,
      );
    addPiece(tally, piece.kind, prepared, snapshots);
    console.error(`${piece.name}: done`);
  }
  console.log(markdownOf(tally));
}

/** The piece's prepared passage and analyses, or nothing where a file is missing or an expert's labels do not line up with the score. */
function preparedOf(
  piece: ReferencePiece,
  options: ReturnType<typeof optionsOf>,
): PreparedPiece | undefined {
  const paths = pathsOf(piece, options.roots);
  const extraction = path.join(options.extracted, `${cacheNameOf(piece)}.json`);
  const files = [extraction, ...paths.analyses];
  if (!files.every((file) => fs.existsSync(file))) return undefined;
  const { steps, measures } = JSON.parse(fs.readFileSync(extraction, "utf8"));
  const job = {
    score: {
      steps: extractedSteps().parse(steps),
      measures: extractedMeasures().parse(measures),
    },
    experts: paths.analyses.map((file) => ({
      name: file,
      text: correctedAnalysis(file, fs.readFileSync(file, "utf8")),
      cadenceTable: undefined,
      marksPhraseEnds: false,
    })),
    ends: piece.ends,
    measures: undefined,
  };
  const prepared = preparedPiece(job);
  const { spans, steps: passageSteps } = prepared.passage;
  const isAligned = prepared.romanTexts.every((text) =>
    isClearlyAligned(alignmentOf(text, spans, passageSteps)),
  );
  return isAligned ? prepared : undefined;
}

function addPiece(
  tally: Tally,
  kind: string,
  { romanTexts, passage }: PreparedPiece,
  snapshots: readonly Snapshot[],
) {
  const onsets = passage.steps.map((step) => step.timestamp);
  const placed = romanTexts.map((each) => placeLabels(each, passage.spans));
  const [one = [], other] = placed;
  const stretches =
    other === undefined
      ? agreedStretchesOfLabels(one)
      : agreedStretchesOfSpans(
          comparedSpansOf(
            expertTimelineOf(one, passage.spans),
            expertTimelineOf(other, passage.spans),
          ),
        );
  const hindsight = readingAt(snapshots[snapshots.length - 1] as Snapshot);
  const last = new Map<string, { relation: string; end: number }>();
  for (const stretch of stretches.filter(
    (each) => each.target.layer === "Chord",
  )) {
    const events = stretchesOf(stretch, onsets);
    const lastEvent = events.at(-1)?.event;
    if (lastEvent === undefined) continue;
    const atTheTime = readingAt(snapshots[lastEvent] as Snapshot);
    for (const { event, length } of events)
      addEvent(
        tally,
        last,
        {
          kind,
          stretch,
          event,
          length,
          onset: Math.max(stretch.onset, onsets[event] ?? 0),
        },
        [atTheTime, hindsight],
      );
  }
}

function addEvent(
  tally: Tally,
  last: Map<string, { relation: string; end: number }>,
  at: Readonly<{
    kind: string;
    stretch: AgreedStretch;
    event: number;
    length: number;
    onset: number;
  }>,
  readings: readonly [ReadingAt, ReadingAt],
) {
  const [then, now] = readings.map((each) =>
    standingOf(each, at.event, at.stretch.target),
  );
  if (then === undefined || now === undefined) return;
  const parting: Parting = partingOf(then.standing, now.standing);
  if (parting === "Preferred") return;
  MOMENTS.forEach((moment, index) => {
    const standing = index === 0 ? then : now;
    const relation =
      standing.standing === "Preferred"
        ? "Preferred"
        : chordRelationOf(at.stretch.target.chord, standing.heard.chord);
    const key = JSON.stringify([at.kind, moment, parting]);
    const previous = last.get(key);
    const isNewPlace =
      previous === undefined ||
      previous.relation !== relation ||
      Math.abs(previous.end - at.onset) > TOLERANCE;
    last.set(key, { relation, end: at.onset + at.length });
    const row = tally.get(`${key}|${relation}`) ?? { time: 0, places: 0 };
    tally.set(`${key}|${relation}`, {
      time: row.time + at.length,
      places: row.places + (isNewPlace ? 1 : 0),
    });
  });
}

function markdownOf(tally: Tally): string {
  const kinds = [
    ...new Set(
      [...tally.keys()].map((key) => JSON.parse(key.split("|")[0] ?? "[]")[0]),
    ),
  ];
  return kinds
    .flatMap((kind) => MOMENTS.map((moment) => tableOf(tally, kind, moment)))
    .join("\n\n");
}

function tableOf(tally: Tally, kind: string, moment: string): string {
  const rowOf = (parting: string, relation: string) =>
    tally.get(`${JSON.stringify([kind, moment, parting])}|${relation}`) ?? {
      time: 0,
      places: 0,
    };
  const totals = PARTINGS.map((parting) =>
    ["Preferred", ...CHORD_RELATIONS].reduce(
      (sum, relation) => sum + rowOf(parting, relation).time,
      0,
    ),
  );
  const cell = (row: { time: number; places: number }, total: number) =>
    row.time === 0
      ? "–"
      : `${row.time.toFixed(1)} (${((100 * row.time) / total).toFixed(1)}%), ${row.places}`;
  const rows = ["Preferred", ...CHORD_RELATIONS].map(
    (relation) =>
      `| ${relation} | ${PARTINGS.map((parting, index) => cell(rowOf(parting, relation), totals[index] ?? 0)).join(" | ")} |`,
  );
  return [
    `### ${kind}: the chord the engine prefers ${moment.toLowerCase()}`,
    "",
    `| Relation to the experts' chord | ${PARTINGS.map((parting, index) => `${parting} (${(totals[index] ?? 0).toFixed(1)} wn)`).join(" | ")} |`,
    "|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function optionsOf(args: readonly string[]) {
  const flagValue = (flag: string) => {
    const at = args.indexOf(flag);
    return at < 0 ? undefined : args[at + 1];
  };
  const corpus = args.find(
    (arg, index) => !arg.startsWith("--") && !args[index - 1]?.startsWith("--"),
  );
  if (corpus === undefined)
    throw new Error("Give the When in Rome Corpus folder as the argument.");
  return {
    set: (flagValue("--set") ?? "full") as SetName,
    roots: {
      Corpus: corpus,
      Tavern:
        flagValue("--tavern") ?? path.join(root, ".cache", "tavern-scores"),
      Beethoven:
        flagValue("--beethoven") ??
        path.join(root, ".cache", "beethoven-scores"),
      Local:
        flagValue("--scores") ??
        path.join(root, "benchmarks", "reference-scores"),
    },
    extracted:
      flagValue("--extracted") ??
      path.join(root, "benchmarks", "reference-scores", ".extracted"),
    saved:
      flagValue("--saved") ??
      path.join(root, ".cache", "harmonic-analysis-engine-output"),
  };
}

/** The name the agreement benchmark keeps a piece's extraction under. */
const cacheNameOf = (piece: ReferencePiece) =>
  piece.score.root === "Local"
    ? piece.folder
    : fileNameOf(`${piece.score.root} ${piece.folder}`);

main(optionsOf(process.argv.slice(2)));
