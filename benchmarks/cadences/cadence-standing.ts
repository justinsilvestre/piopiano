/**
 * What the engine does with cadences: at each of the experts' cadences, whether it names one of the same family within a beat of the arrival,
 * at the time (a measure after the arrival) and in hindsight (after the whole piece), and which cadences it names where no expert gives one.
 * A cadence counts as named while it is live, since the analysis screen shows exactly those, and as preferred where it is as likely as
 * the likeliest way of hearing makes anything, which the screen calls "most likely".
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import { hypothesesPassing } from "../readings/hypothesis-index.ts";
import type { CadenceKind } from "../references/cadence-labels.ts";
import {
  type CadenceFamily,
  familyOfKind,
  type ScoreFacts,
} from "../references/cadence-of-numerals.ts";
import {
  type CadenceAgreement,
  type Derivation,
  isNear,
  type ReferenceCadence,
  type ReferenceCadences,
} from "../references/reference-cadences.ts";
import { placeOf } from "../references/time-place.ts";
import { type FineCadenceKind, fineKindOf } from "./cadence-kind-split.ts";

export type CadenceStanding =
  | "Preferred"
  | "Named"
  | "OtherKind"
  | "SetAside"
  | "NeverNamed";

/**
 * An expert's cadence, where it is, and what the engine names there at the time and in hindsight.
 * `onset` is where it arrives in whole notes, and `measureLength` and `beat` are the lengths of its measure and of a beat there.
 * `kindAtTheTime` and `kindInHindsight` say the same of cadences of the expert's own kind, so that a PAC counts as named only by a PAC.
 * Where the engine names no cadence of the family there in hindsight, `unmet` gives the conditions of the family's definition
 * that its set-aside hypotheses there fail.
 */
export type CadenceResult = Readonly<{
  kind: CadenceKind;
  agreement: CadenceAgreement;
  expert: string;
  source: ReferenceCadence["source"];
  where: string;
  key: string;
  atTheTime: CadenceStanding;
  hindsight: CadenceStanding;
  kindAtTheTime: CadenceStanding;
  kindInHindsight: CadenceStanding;
  onset: number;
  measureLength: number;
  beat: number;
  unmet: readonly string[];
}>;

/**
 * A place where the engine names cadences that no expert gives: the kinds named, those of them most likely, and those the experts' numerals give there,
 * and the same split into finer kinds (see `cadence-kind-split.ts`).
 */
export type FalsePlace = Readonly<{
  where: string;
  kinds: readonly CadenceKind[];
  mostLikely: readonly CadenceKind[];
  onExpertChords: readonly CadenceKind[];
  fineKinds: readonly FineCadenceKind[];
  mostLikelyFineKinds: readonly FineCadenceKind[];
}>;

/** A place where the experts give different families of cadence, with how many of them the engine names at the time and in hindsight. */
export type DifferPlace = Readonly<{
  where: string;
  families: readonly CadenceFamily[];
  atTheTime: number;
  hindsight: number;
}>;

export type CadenceFigures = Readonly<{
  minutes: number;
  references: readonly CadenceResult[];
  differences: readonly DifferPlace[];
  falseAtTheTime: readonly FalsePlace[];
  falseInHindsight: readonly FalsePlace[];
  derivations: readonly Derivation[];
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods">;

/** The passage as this measure needs it: each event's onset in whole notes, and the music's length in minutes. */
export type CadencePassage = Readonly<{
  onsets: readonly number[];
  minutes: number;
}>;

export function cadenceFiguresOf(
  reference: ReferenceCadences,
  snapshots: readonly Reading[],
  passage: CadencePassage,
  score: ScoreFacts,
): CadenceFigures {
  const last = snapshots.at(-1);
  const look = { snapshots, onsets: passage.onsets, score };
  const standingsOf = (onset: number, measure: number, family: CadenceFamily) =>
    standingsAt({ onset, measure, family });
  const standingsAt = (target: Target) =>
    ({
      atTheTime: standingAt(
        look,
        atTheTimeOf(look, target.onset, target.measure),
        target,
      ),
      hindsight: standingAt(look, last, target),
    }) as const;
  const kindStandingsOf = ({ onset, measure, kind }: ReferenceCadence) => {
    const family = familyOfKind(kind);
    const { atTheTime, hindsight } = standingsAt({
      onset,
      measure,
      family,
      kind,
    });
    return { kindAtTheTime: atTheTime, kindInHindsight: hindsight };
  };
  const where = (onset: number, measure: number) =>
    placeOf(onset, score.spans, score.beatLengthAt(measure));
  return {
    minutes: passage.minutes,
    references: reference.cadences.map((each) => ({
      kind: each.kind,
      agreement: each.agreement,
      expert: each.expert,
      source: each.source,
      where: where(each.onset, each.measure),
      key: keyName(each.key),
      ...standingsOf(each.onset, each.measure, familyOfKind(each.kind)),
      ...kindStandingsOf(each),
      onset: each.onset,
      measureLength: score.spans.get(each.measure)?.length ?? 0,
      beat: score.beatLengthAt(each.measure),
      unmet: unmetAt(look, last, {
        onset: each.onset,
        measure: each.measure,
        family: familyOfKind(each.kind),
      }),
    })),
    differences: differPlacesOf(reference.cadences, score).map((each) => {
      const offered = (moment: "atTheTime" | "hindsight") =>
        each.families.filter((family) =>
          isNamed(standingsOf(each.onset, each.measure, family)[moment]),
        ).length;
      return {
        where: where(each.onset, each.measure),
        families: each.families,
        atTheTime: offered("atTheTime"),
        hindsight: offered("hindsight"),
      };
    }),
    falseAtTheTime: falsePlacesOf(shownAtTheTime(look), reference, look),
    falseInHindsight: falsePlacesOf(
      last === undefined ? [] : shownIn(last, 0, passage.onsets.length - 1),
      reference,
      look,
    ),
    derivations: reference.derivations,
  };
}

const isNamed = (standing: CadenceStanding) =>
  standing === "Preferred" || standing === "Named";

type Look = Readonly<{
  snapshots: readonly Reading[];
  onsets: readonly number[];
  score: ScoreFacts;
}>;

/** Where an expert's cadence arrives and its family, and its kind where cadences are to match it by kind rather than by family. */
type Target = Readonly<{
  onset: number;
  measure: number;
  family: CadenceFamily;
  kind?: CadenceKind;
}>;

/** The snapshot a measure after the arrival: at the last event before then, or the last event of the passage. */
function atTheTimeOf(
  { snapshots, onsets, score }: Look,
  onset: number,
  measure: number,
): Reading | undefined {
  const until = onset + (score.spans.get(measure)?.length ?? 0);
  const event = onsets.filter((each) => each < until - TOLERANCE).length - 1;
  return snapshots[Math.min(event, snapshots.length - 1)];
}

function standingAt(
  look: Look,
  reading: Reading | undefined,
  target: Target,
): CadenceStanding {
  if (reading === undefined) return "NeverNamed";
  const { near, same } = cadencesNear(look, reading, target);
  const live = same.filter(isLive);
  if (live.some((each) => isMostLikely(reading, each))) return "Preferred";
  if (live.length > 0) return "Named";
  if (near.some(isLive)) return "OtherKind";
  return same.length > 0 ? "SetAside" : "NeverNamed";
}

/** The cadences, settled or not, arriving within a beat of the target, and those of them of its family, or of its kind where it has one. */
function cadencesNear(look: Look, reading: Reading, target: Target) {
  const beat = look.score.beatLengthAt(target.measure);
  const [from, to] = eventsWithin(
    look.onsets,
    target.onset - beat,
    target.onset + beat,
  );
  const near = cadencesMeeting(reading.hypotheses, from, to).filter((each) =>
    arrivals(each, look.onsets).some((onset) =>
      isNear(onset, target, look.score),
    ),
  );
  const same = near.filter((each) =>
    target.kind === undefined
      ? familyOfKind(kindOfCadence(each)) === target.family
      : kindOfCadence(each) === target.kind,
  );
  return { near, same };
}

/**
 * Where no cadence of the target's family is live, the conditions of the family's definition that its hypotheses there fail, each once,
 * leaving out findings and conditions that may still be met.
 */
function unmetAt(
  look: Look,
  reading: Reading | undefined,
  target: Target,
): readonly string[] {
  if (reading === undefined) return [];
  const { same } = cadencesNear(look, reading, target);
  if (same.some(isLive)) return [];
  const failed = same.flatMap((each) =>
    each.reasons.filter(
      (reason) => !reason.isMet && !reason.isFinding && !reason.isPending,
    ),
  );
  return [...new Set(failed.map((reason) => reason.condition))].sort();
}

/** Where the cadence's goal chord begins, and where the cadence is heard from. */
const arrivals = (cadence: CadenceHypothesis, onsets: readonly number[]) =>
  [cadence.goalStart, cadence.start].flatMap((event) => onsets[event] ?? []);

const isMostLikely = (reading: Reading, cadence: CadenceHypothesis) =>
  (reading.likelihoods.get(cadence.id) ?? 0) >= 1 - TOLERANCE;

/** The engine's kind of cadence as the experts' kinds name it: a Phrygian cadence is a half cadence. */
export function kindOfCadence(cadence: CadenceHypothesis): CadenceKind {
  switch (cadence.cadence) {
    case "Authentic":
      return cadence.pattern.id === "perfect-authentic-cadence" ? "PAC" : "IAC";
    case "Half":
    case "Phrygian":
      return "HC";
    case "Deceptive":
      return "DC";
    case "Evaded":
      return "EC";
    case "Plagal":
      return "PC";
  }
}

/** The first and last events whose onsets fall within the times, both included. */
function eventsWithin(
  onsets: readonly number[],
  from: number,
  to: number,
): readonly [number, number] {
  const first = onsets.findIndex((each) => each >= from - TOLERANCE);
  const last = onsets.filter((each) => each <= to + TOLERANCE).length - 1;
  return first < 0 ? [onsets.length, onsets.length] : [first, last];
}

/** The cadence hypotheses, settled or not, whose spans meet the events from `from` to `to`, both included. */
function cadencesMeeting(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  from: number,
  to: number,
): readonly CadenceHypothesis[] {
  if (to < from) return [];
  if ("meeting" in hypotheses && typeof hypotheses.meeting === "function")
    return (
      hypotheses.meeting(["Cadence"], from, to) as readonly Hypothesis[]
    ).flatMap((each) => (each.kind === "Cadence" ? [each] : []));
  return hypothesesPassing(hypotheses, isCadence).filter(
    (each) => each.start <= to && (each.end === undefined || each.end > from),
  );
}

const isCadence = (each: Hypothesis): each is CadenceHypothesis =>
  each.kind === "Cadence";

/** A cadence shown, whether it is most likely, and the hypotheses of the snapshot it was first shown in, which its chords are read from. */
type Shown = Readonly<{
  cadence: CadenceHypothesis;
  isMostLikely: boolean;
  hypotheses: Reading["hypotheses"];
}>;

/** Each live cadence of the snapshot whose span meets the events, and whether it is most likely there. */
function shownIn(reading: Reading, from: number, to: number): readonly Shown[] {
  return cadencesMeeting(reading.hypotheses, from, to)
    .filter(isLive)
    .map((cadence) => ({
      cadence,
      isMostLikely: isMostLikely(reading, cadence),
      hypotheses: reading.hypotheses,
    }));
}

/**
 * Every cadence shown at the time: live in the snapshot of an event no more than a measure after it arrives, most likely if it is so at any of them.
 * A half cadence is opened only once the melody has rested, which may be after the beat it is heard for.
 */
function shownAtTheTime({ snapshots, onsets, score }: Look): readonly Shown[] {
  const found = new Map<string, Shown>();
  let from = 0;
  snapshots.forEach((reading, event) => {
    const now = onsets[event] ?? 0;
    const since = now - (spanAt(now, score)?.length ?? 0);
    while ((onsets[from] ?? now) < since - TOLERANCE) from++;
    const recent = shownIn(reading, from, event).filter((each) =>
      arrivals(each.cadence, onsets).some((time) => time >= since - TOLERANCE),
    );
    for (const each of recent) {
      const known = found.get(each.cadence.id);
      found.set(each.cadence.id, {
        cadence: known?.cadence ?? each.cadence,
        isMostLikely: (known?.isMostLikely ?? false) || each.isMostLikely,
        hypotheses: known?.hypotheses ?? each.hypotheses,
      });
    }
  });
  return [...found.values()];
}

/** The places of the cadences shown that no expert gives within a beat of, grouped by where their goal arrives. */
function falsePlacesOf(
  shown: readonly Shown[],
  reference: ReferenceCadences,
  look: Look,
): readonly FalsePlace[] {
  const experts = reference.byExpert;
  const places = new Map<number, Shown[]>();
  for (const each of shown) {
    const times = arrivals(each.cadence, look.onsets);
    const isGiven = experts.some((expert) =>
      expert.cadences.some((cadence) =>
        times.some((time) => isNear(time, cadence, look.score)),
      ),
    );
    const goal = times[0];
    if (isGiven || goal === undefined) continue;
    places.set(goal, [...(places.get(goal) ?? []), each]);
  }
  return [...places]
    .sort(([one], [other]) => one - other)
    .map(([onset, all]) => {
      const kinds = (isMet: (each: Shown) => boolean) => [
        ...new Set(
          all.filter(isMet).map((each) => kindOfCadence(each.cadence)),
        ),
      ];
      const onChords = experts.flatMap((expert) => expert.familiesAt(onset));
      const before = cadenceBefore(experts, onset);
      const fineKinds = (isMet: (each: Shown) => boolean) => [
        ...new Set(
          all
            .filter(isMet)
            .map((each) => fineKindOf(each.cadence, each.hypotheses, before)),
        ),
      ];
      return {
        where: placeOf(onset, look.score.spans, beatAt(onset, look.score)),
        kinds: kinds(() => true),
        mostLikely: kinds((each) => each.isMostLikely),
        onExpertChords: kinds((each) =>
          onChords.includes(familyOfKind(kindOfCadence(each.cadence))),
        ),
        fineKinds: fineKinds(() => true),
        mostLikelyFineKinds: fineKinds((each) => each.isMostLikely),
      };
    });
}

/** The cadence any expert gives last before the time. */
function cadenceBefore(
  experts: ReferenceCadences["byExpert"],
  onset: number,
): ReferenceCadences["byExpert"][number]["cadences"][number] | undefined {
  return experts
    .flatMap((expert) => expert.cadences)
    .filter((each) => each.onset < onset - TOLERANCE)
    .sort((one, other) => one.onset - other.onset)
    .at(-1);
}

/** The length of a beat at a time, in the measure that holds it. */
function beatAt(onset: number, score: ScoreFacts): number {
  return score.beatLengthAt(measureAt(onset, score)?.[0] ?? 0);
}

/** The span of the measure that holds the time. */
const spanAt = (onset: number, score: ScoreFacts) =>
  measureAt(onset, score)?.[1];

function measureAt(onset: number, score: ScoreFacts) {
  return [...score.spans].find(
    ([, span]) =>
      span.start <= onset + TOLERANCE &&
      onset < span.start + span.length - TOLERANCE,
  );
}

/** The places where the experts give different families of cadence, each once, with the families given there. */
function differPlacesOf(
  cadences: readonly ReferenceCadence[],
  score: ScoreFacts,
): readonly (Target & { families: readonly CadenceFamily[] })[] {
  const places: (Target & { families: CadenceFamily[] })[] = [];
  for (const each of cadences) {
    if (each.agreement !== "OtherKind") continue;
    const families = [familyOfKind(each.kind), ...each.otherFamilies];
    const known = places.find((place) => isNear(each.onset, place, score));
    if (known === undefined)
      places.push({ ...each, family: families[0] ?? "Authentic", families });
    else known.families = [...new Set([...known.families, ...families])];
  }
  return places;
}

const TOLERANCE = 1e-6;
