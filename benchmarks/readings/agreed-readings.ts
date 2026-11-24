/**
 * Where the experts name the same key or the same chord, how far the engine offers and prefers that reading, by time,
 * and the stretches where it prefers another reading, with where the experts' reading stands there.
 * With one expert, the expert's own readings take the place of the shared ones.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import {
  addedParting,
  NO_PARTINGS,
  type Parted,
  type PartingTally,
  partingOf,
  summedPartings,
} from "./agreed-partings.ts";
import type { Heard } from "./heard-at.ts";
import {
  type PartingPlace,
  partingPlacesOf,
  placeCountsOf,
} from "./parting-places.ts";
import {
  AS_HELD,
  type Offering,
  type ReadingAt,
  readingAt,
  type Standing,
  standingOf,
  type Target,
} from "./reading-standing.ts";
import { stretchesOf } from "./time-agreement.ts";

/** A stretch of shared reading: its time, the reading as a target, and the reading in words. */
export type AgreedStretch = Readonly<{
  onset: number;
  end: number;
  target: Target;
  reading: string;
}>;

/** Time in whole notes in each standing, the time in all, and the greatest likelihood of a live hypothesis holding the reading, weighted by time. */
export type StandingTally = Readonly<
  Record<Standing, number> & { time: number; likelihood: number }
>;

export type LayerStandings = Readonly<{
  key: StandingTally;
  chord: StandingTally;
}>;

/** The standings at the time and in hindsight, and from the two together, how the engine parts from the reading. */
export type AgreedFigures = Readonly<{
  atTheTime: LayerStandings;
  hindsight: LayerStandings;
  partings: Readonly<{ key: PartingTally; chord: PartingTally }>;
}>;

/** A stretch, in hindsight, where the engine prefers another reading than the experts' shared one, with how it parts from theirs. */
export type Divergence = Readonly<{
  layer: Target["layer"];
  onset: number;
  end: number;
  event: number;
  reading: string;
  heard: string;
  standing: Standing;
  parting: Parted;
  likelihood: number;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">;

const NOTHING: StandingTally = {
  time: 0,
  likelihood: 0,
  Preferred: 0,
  RankedBehind: 0,
  SetAside: 0,
  NeverOpened: 0,
};

const TOLERANCE = 1e-9;

/** The stretches over which two experts name the same key, or the same chord, a cadential six-four counting the same in either reading. */
export function agreedStretchesOfSpans(
  spans: readonly ComparedSpan[],
): readonly AgreedStretch[] {
  return spans.flatMap((span) => {
    const { first, second } = span;
    const numerals =
      first.numeral === second.numeral
        ? first.numeral
        : `${first.numeral} / ${second.numeral}`;
    const isSameChord = span.chord || span.disagreement === "CadentialSixFour";
    return [
      ...(span.key ? [stretchOf(span, "Key", first, keyName(first.key))] : []),
      ...(isSameChord
        ? [
            stretchOf(
              span,
              "Chord",
              first,
              `${numerals} in ${keyName(first.key)}`,
            ),
          ]
        : []),
    ];
  });
}

/** Every label of one expert, as a stretch of its key and of its chord. */
export function agreedStretchesOfLabels(
  labels: readonly PlacedLabel[],
): readonly AgreedStretch[] {
  return labels.flatMap((label) => {
    const span = { start: label.onset, end: label.end };
    return [
      stretchOf(span, "Key", label, keyName(label.key)),
      ...(label.chord === undefined
        ? []
        : [
            stretchOf(
              span,
              "Chord",
              label,
              `${label.numeral} in ${keyName(label.key)}`,
            ),
          ]),
    ];
  });
}

function stretchOf(
  { start, end }: Readonly<{ start: number; end: number }>,
  layer: Target["layer"],
  label: Pick<PlacedLabel, "key" | "chord">,
  reading: string,
): AgreedStretch {
  return {
    onset: start,
    end,
    target: { layer, key: label.key, chord: label.chord },
    reading,
  };
}

/**
 * The figures over the stretches, and the places where the engine does not prefer the reading in hindsight,
 * given every snapshot of the passage, one per event, each event's onset, and which hypotheses count as offered.
 */
export function agreedReadingsOf(
  stretches: readonly AgreedStretch[],
  snapshots: readonly Reading[],
  eventOnsets: readonly number[],
  offering: Offering = AS_HELD,
): Readonly<{ figures: AgreedFigures; places: readonly PartingPlace[] }> {
  const readings = new Map<number, ReadingAt>();
  const readingOf = (index: number) => {
    const snapshot = snapshots[index];
    if (snapshot === undefined) return undefined;
    if (!readings.has(index)) readings.set(index, readingAt(snapshot));
    return readings.get(index);
  };
  const tallies = {
    atTheTime: { key: NOTHING, chord: NOTHING },
    hindsight: { key: NOTHING, chord: NOTHING },
    partings: { key: NO_PARTINGS, chord: NO_PARTINGS },
  };
  const divergences = { Key: [] as Divergence[], Chord: [] as Divergence[] };
  for (const stretch of stretches) {
    const events = stretchesOf(stretch, eventOnsets);
    const atTheTime = readingOf(events.at(-1)?.event ?? -1);
    const hindsight = readingOf(snapshots.length - 1);
    const layer = stretch.target.layer === "Key" ? "key" : "chord";
    for (const { event, length } of events) {
      const then =
        atTheTime && standingOf(atTheTime, event, stretch.target, offering);
      const now =
        hindsight && standingOf(hindsight, event, stretch.target, offering);
      const parting = then && now && partingOf(then.standing, now.standing);
      if (then && now)
        tallies.partings[layer] = addedParting(
          tallies.partings[layer],
          then.standing,
          now.standing,
          length,
        );
      if (then)
        tallies.atTheTime[layer] = added(
          tallies.atTheTime[layer],
          then,
          length,
        );
      if (now === undefined) continue;
      tallies.hindsight[layer] = added(tallies.hindsight[layer], now, length);
      if (parting !== undefined && parting !== "Preferred")
        joinInto(divergences[stretch.target.layer], {
          layer: stretch.target.layer,
          onset: Math.max(stretch.onset, eventOnsets[event] ?? 0),
          end: Math.min(stretch.end, eventOnsets[event + 1] ?? stretch.end),
          event,
          reading: stretch.reading,
          heard: heardWords(now.heard, stretch.target.layer),
          standing: now.standing,
          parting,
          likelihood: now.likelihood,
        });
    }
  }
  const places = partingPlacesOf([...divergences.Chord, ...divergences.Key]);
  return { figures: withPlaces(tallies, places), places };
}

function withPlaces(
  figures: AgreedFigures,
  places: readonly PartingPlace[],
): AgreedFigures {
  const { key, chord } = figures.partings;
  return {
    ...figures,
    partings: {
      key: { ...key, places: placeCountsOf(places, "Key") },
      chord: { ...chord, places: placeCountsOf(places, "Chord") },
    },
  };
}

function added(
  tally: StandingTally,
  {
    standing,
    likelihood,
  }: Readonly<{ standing: Standing; likelihood: number }>,
  length: number,
): StandingTally {
  return {
    ...tally,
    time: tally.time + length,
    likelihood: tally.likelihood + likelihood * length,
    [standing]: tally[standing] + length,
  };
}

/** Adds the divergence, joined to the last one of its layer where it carries straight on from it with the same readings, standing, and parting. */
function joinInto(divergences: Divergence[], next: Divergence) {
  const last = divergences.at(-1);
  const isSame =
    last !== undefined &&
    Math.abs(last.end - next.onset) < TOLERANCE &&
    last.parting === next.parting &&
    last.reading === next.reading &&
    last.heard === next.heard &&
    last.standing === next.standing;
  if (!isSame) divergences.push(next);
  else
    divergences[divergences.length - 1] = {
      ...last,
      end: next.end,
      likelihood: Math.max(last.likelihood, next.likelihood),
    };
}

function heardWords(heard: Heard, layer: Target["layer"]): string {
  const key = heard.key ? keyName(heard.key) : "no key";
  if (layer === "Key") return key;
  if (heard.chord === undefined) return "no chord";
  return `${nameOf(heard.chord.root)} ${heard.chord.quality} (${heard.numeral ?? "–"}) in ${key}`;
}

/** Sums the figures of several pieces. */
export function summedAgreedFigures(
  all: readonly AgreedFigures[],
): AgreedFigures {
  const sum = (
    moment: "atTheTime" | "hindsight",
    layer: keyof LayerStandings,
  ) =>
    all.reduce((total, each) => {
      const tally = each[moment][layer];
      return {
        time: total.time + tally.time,
        likelihood: total.likelihood + tally.likelihood,
        Preferred: total.Preferred + tally.Preferred,
        RankedBehind: total.RankedBehind + tally.RankedBehind,
        SetAside: total.SetAside + tally.SetAside,
        NeverOpened: total.NeverOpened + tally.NeverOpened,
      };
    }, NOTHING);
  return {
    atTheTime: {
      key: sum("atTheTime", "key"),
      chord: sum("atTheTime", "chord"),
    },
    hindsight: {
      key: sum("hindsight", "key"),
      chord: sum("hindsight", "chord"),
    },
    partings: {
      key: summedPartings(all.map((each) => each.partings.key)),
      chord: summedPartings(all.map((each) => each.partings.chord)),
    },
  };
}
