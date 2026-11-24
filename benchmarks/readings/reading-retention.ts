/**
 * Whether the analysis keeps an expert's reading among its rival hypotheses over a label's span, how likely it holds it,
 * and how many rival readings it keeps alongside, for the key and for the chord.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isChordReading,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import { ofKindAt, readingKindOf } from "./hypothesis-index.ts";
import { isSameKey, readsChordReadingAs } from "./same-reading.ts";
import { isShownAt, likelihoodAt } from "./shown-at.ts";
import { stretchesOf } from "./time-agreement.ts";

/**
 * For one layer, each figure summed over the label's events and weighted by each event's time in whole notes:
 * the time during which a hypothesis the screen shows reads the music as the expert does, the greatest likelihood there of such a hypothesis,
 * and the number of distinct readings among the hypotheses shown. Dividing by the label's time gives the share or the average.
 */
export type LayerRetention = Readonly<{
  kept: number;
  likelihood: number;
  readings: number;
}>;

/** The label's time, and the retention of its key and of its chord. */
export type Retention = Readonly<{
  time: number;
  key: LayerRetention;
  chord: LayerRetention;
}>;

/** A label's retention in hindsight, from the passage's last snapshot, and at the time, from the snapshot at the last event of its span. */
export type Retentions = Readonly<{
  hindsight: Retention;
  atTheTime: Retention;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">;

type Layer = Readonly<{
  kind: "Key" | "Chord";
  readsAsExpert: (hypothesis: Hypothesis, event: number) => boolean;
  readingOf: (hypothesis: Hypothesis) => string;
}>;

/** Each label's retentions, given every snapshot of the passage, one per event, and each event's onset. */
export function retentionsOf(
  labels: readonly PlacedLabel[],
  snapshots: readonly Reading[],
  eventOnsets: readonly number[],
): readonly Retentions[] {
  const last = snapshots.at(-1);
  return labels.map((label) => {
    const lastEvent = stretchesOf(label, eventOnsets).at(-1)?.event;
    const atTheTime =
      lastEvent === undefined ? undefined : snapshots[lastEvent];
    return {
      hindsight: retentionOf(label, last, eventOnsets),
      atTheTime: retentionOf(label, atTheTime, eventOnsets),
    };
  });
}

export function retentionOf(
  label: PlacedLabel,
  reading: Reading | undefined,
  eventOnsets: readonly number[],
): Retention {
  const stretches = stretchesOf(label, eventOnsets);
  const layer = (kind: Layer["kind"]) =>
    layerRetention(layersOf(label)[kind], { reading, stretches });
  return {
    time: label.end - label.onset,
    key: layer("Key"),
    chord: layer("Chord"),
  };
}

function layerRetention(
  layer: Layer,
  {
    reading,
    stretches,
  }: Readonly<{
    reading: Reading | undefined;
    stretches: ReturnType<typeof stretchesOf>;
  }>,
): LayerRetention {
  let kept = 0;
  let likelihood = 0;
  let readings = 0;
  for (const { event, length } of stretches) {
    const covering = (
      reading
        ? ofKindAt(reading.hypotheses, readingKindOf(layer.kind), event)
        : []
    ).filter(
      (each) => reading !== undefined && isShownAt(reading, each, event),
    );
    const asExpert = covering.filter((each) =>
      layer.readsAsExpert(each, event),
    );
    const likelihoods = asExpert.map((each) =>
      reading === undefined ? 0 : likelihoodAt(reading, each, event),
    );
    if (asExpert.length > 0) kept += length;
    likelihood += Math.max(0, ...likelihoods) * length;
    readings += new Set(covering.map(layer.readingOf)).size * length;
  }
  return { kept, likelihood, readings };
}

function layersOf(label: PlacedLabel): Readonly<Record<Layer["kind"], Layer>> {
  return {
    Key: {
      kind: "Key",
      readsAsExpert: (each) =>
        each.kind === "Key" && isSameKey(each.key, label.key),
      readingOf: (each) =>
        each.kind === "Key"
          ? `${pitchClassOf(each.key.tonic)} ${each.key.mode}`
          : "",
    },
    Chord: {
      kind: "Chord",
      readsAsExpert: (each, event) =>
        isChordReading(each) && readsChordReadingAs(each, label, event),
      readingOf: (each) =>
        isChordReading(each)
          ? `${pitchClassOf(each.chord.root)} ${each.chord.quality}`
          : "",
    },
  };
}

/** The retentions of several labels or passages added together. */
export function summedRetentions(all: readonly Retentions[]): Retentions {
  const sum = (moment: keyof Retentions): Retention => ({
    time: total(all.map((each) => each[moment].time)),
    key: summedLayer(all.map((each) => each[moment].key)),
    chord: summedLayer(all.map((each) => each[moment].chord)),
  });
  return { hindsight: sum("hindsight"), atTheTime: sum("atTheTime") };
}

function summedLayer(layers: readonly LayerRetention[]): LayerRetention {
  return {
    kept: total(layers.map((each) => each.kept)),
    likelihood: total(layers.map((each) => each.likelihood)),
    readings: total(layers.map((each) => each.readings)),
  };
}

const total = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0);
