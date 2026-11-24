import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { analysisDeltasOf } from "#state/harmonicAnalysis/engine/output/analysisDeltas.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/output/toAnalysis.ts";
import {
  type Entry,
  type EventDelta,
  rankingFromDelta,
} from "#state/harmonicAnalysis/record/analysisDelta.ts";
import { AnalysisRecord } from "#state/harmonicAnalysis/record/analysisRecord.ts";

const deltas = [...analysisDeltasOf(observe(steps))];
/** The analysis the whole-passage conversion makes of the same notes, which the deltas must agree with. */
const analysis = toAnalysis(
  { title: "", composer: "", excerpt: "", musicXml: "" },
  observe(steps),
  analyse(observe(steps)),
);

/** The values of a map after each event, as the deltas give them. */
function mapsAfterEach<V>(
  entriesOf: (delta: EventDelta) => readonly Entry<V>[],
): readonly ReadonlyMap<string, V>[] {
  const map = new Map<string, V>();
  return deltas.map((delta) => {
    for (const [key, value] of entriesOf(delta))
      if (value === undefined) map.delete(key);
      else map.set(key, value);
    return new Map(map);
  });
}

function rankingsAfterEach() {
  let rankings: Partial<Record<string, Ranking>> = {};
  return deltas.map((delta) => {
    rankings = Object.fromEntries(
      Object.entries(delta.rankings).map(([kind, each]) => [
        kind,
        rankingFromDelta(each, rankings[kind]),
      ]),
    );
    return rankings;
  });
}

/** The engine's layer of each hypothesis it held at any event. */
const engineLayerOf = new Map(
  deltas.flatMap((delta) =>
    delta.held.hypotheses.flatMap(([id, each]) =>
      each === undefined ? [] : [[id, each.layer] as const],
    ),
  ),
);

const pairKey = (pair: readonly string[]) => [...pair].sort().join(" ");

describe("analysisDeltasOf, on the Clementi passage", () => {
  it("gives one delta for each event", () => {
    expect(deltas.length).toBe(analysis.events.length);
  });

  it("gives each event's revisions as the whole analysis does", () => {
    expect(deltas.map((each) => each.revisions)).toEqual(
      analysis.events.map((each) => each.revisions),
    );
  });

  it("gives at every event the likelihoods the whole analysis has", () => {
    expect(mapsAfterEach((delta) => delta.held.likelihoods)).toEqual(
      analysis.events.map((each) => new Map(each.likelihoods)),
    );
  });

  it("gives at every event the joined hypotheses the whole analysis holds", () => {
    expect(mapsAfterEach((delta) => delta.held.hypotheses)).toEqual(
      analysis.snapshots?.map((each) => new Map(each.hypotheses)),
    );
  });

  it("gives at every event the rankings the whole analysis holds", () => {
    expect(rankingsAfterEach()).toEqual(
      analysis.snapshots?.map((each) => each.rankings),
    );
  });

  it("describes in the end each hypothesis shown as the whole analysis does", () => {
    const described = new Map(
      deltas.flatMap((delta) => delta.described.map((each) => [each.id, each])),
    );
    expect([...described.values()]).toEqual(
      analysis.hypotheses?.map(({ rivals, dependsOn, ...rest }) => rest),
    );
  });

  it("finds the rivals the whole analysis lists outside the engine's Function layer, in either direction", () => {
    const found = deltas.flatMap((delta) => delta.rivals.map(pairKey));
    const listed = (analysis.hypotheses ?? [])
      .filter((each) => engineLayerOf.get(each.id) !== "Function")
      .flatMap((each) =>
        (each.rivals ?? []).map((rival) => pairKey([each.id, rival])),
      );
    expect(new Set(found)).toEqual(new Set(listed));
  });

  it("sends no pair of hypotheses of the engine's Function layer", () => {
    const sent = deltas.flatMap((delta) =>
      delta.rivals.filter((pair) =>
        pair.every((id) => engineLayerOf.get(id) === "Function"),
      ),
    );
    expect(sent).toEqual([]);
  });

  it("lets a record of the deltas give each hypothesis in the end the rivals the whole analysis lists", () => {
    const record = new AnalysisRecord(observe(steps));
    for (const delta of deltas) record.append(delta);
    const last = deltas.length - 1;
    const symmetric = new Map<string, Set<string>>();
    const add = (id: string, rival: string) =>
      symmetric.set(id, (symmetric.get(id) ?? new Set()).add(rival));
    for (const each of analysis.hypotheses ?? [])
      for (const rival of each.rivals ?? []) {
        add(each.id, rival);
        add(rival, each.id);
      }
    expect(
      (analysis.hypotheses ?? []).map(
        ({ id }) => new Set(record.rivalIdsBy(id, last)),
      ),
    ).toEqual(
      (analysis.hypotheses ?? []).map(
        ({ id }) => symmetric.get(id) ?? new Set(),
      ),
    );
  });

  it("gives in the end what each hypothesis rests on as the whole analysis does", () => {
    const resting = mapsAfterEach((delta) => delta.resting).at(-1);
    expect(
      (analysis.hypotheses ?? []).map((each) => resting?.get(each.id) ?? []),
    ).toEqual((analysis.hypotheses ?? []).map((each) => each.dependsOn ?? []));
  });
});
