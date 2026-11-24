/** Writes as Markdown what the engine does with cadences: tables by kind of piece for the summary, and a line per place for a piece's report. */

import {
  CADENCE_KINDS,
  type CadenceKind,
} from "../references/cadence-labels.ts";
import type { CadenceAgreement } from "../references/reference-cadences.ts";
import {
  FINE_CADENCE_KINDS,
  type FineCadenceKind,
  KINDS_CAPLIN_LEAVES_OUT,
} from "./cadence-kind-split.ts";
import type {
  CadenceFigures,
  CadenceResult,
  CadenceStanding,
  DifferPlace,
  FalsePlace,
} from "./cadence-standing.ts";

/** Says in sentences where the experts' cadences come from and what the tables count. */
export const CADENCE_EXPLANATION =
  "**The experts' cadences.** DCML's annotators label cadences (PAC, IAC, HC, DC, EC, PC) in their own harmonies tables; the When in Rome copies of their analyses leave the labels out, so they are read from DCML's tables. The TAVERN encoders mark the end of each phrase with `||`; their cadences are **derived from those marks**, one at each mark where the chords up to it make a cadence. No other expert labels cadences or marks phrase ends, so theirs are **derived, not labelled**: from the expert's numerals by the chords of Kostka, Payne, and Almén (authentic, perfect and imperfect, pp. 145–147; half, p. 147; deceptive, V–vi or V–VI, pp. 88–89 and 147; plagal, p. 148; the cadential six-four standing for its V, p. 135), where the progression also shows three signs of ending a phrase: its chords are in root position (Burstein and Straus, p. 112), its goal falls on a stronger beat than the chord before it, or both fall on downbeats, or it is the expert's last chord (KPA pp. 145, 149), and it ends a passage of at least two measures since the expert's last cadence (KPA p. 147). A perfect authentic cadence has V and I in root position and the tonic as the highest note sounding at the goal. Both experts: the other expert's numerals give a cadence of the same family (authentic, half, deceptive, evaded, plagal) within a beat, as a cadence of their own, or by the chords alone where that expert neither labels cadences nor marks phrase ends; other kind: they give another family there; one expert: they give none; only expert: the piece has one analysis. Named: a live cadence of the same family within a beat of the arrival, which the analysis screen shows; preferred: one of them is most likely; another kind only: the engine names a cadence there, of another family; set aside: its cadence of the family there is unlikely or closed; never named: it has none there. At the time is a measure after the arrival, in hindsight after the whole piece. Dropped: named at the time and not in hindsight. Shares are of the cadences in the row.";

const BY_KIND_EXPLANATION =
  "The experts' perfect and imperfect authentic cadences again, where a cadence counts as named only by one of the expert's own kind: a PAC by a PAC, an IAC by an IAC. Another kind only: the engine names a cadence there of another kind, such as an IAC at an expert's PAC. The other kinds are each a family of their own, so the table above gives them.";

/** The kinds that share a family with another kind, so that naming the family does not name the kind. */
const KINDS_WITHIN_A_FAMILY: readonly CadenceKind[] = ["PAC", "IAC"];

const FALSE_EXPLANATION =
  "Places where the engine shows a cadence and no expert gives one, labelled or derived, within a beat: at the time, shown within a measure after it arrives; in hindsight, live after the whole piece. Per minute counts places for each minute of the music at its written tempo (120 quarter notes a minute where none is written). Most likely: places where such a cadence is most likely; on the experts' chords: places where an expert's numerals give the same family by the chords alone, though no sign of a phrase's end does.";

const FINE_EXPLANATION =
  "The same places, split by the engine's finer kind of cadence: a PAC; a codetta, an authentic cadence in root position after an expert's PAC in the same key with no other expert's cadence between; an IAC in root position, with V and I inverted, or from vii°; a plagal cadence; a half cadence on a V triad in root position, on V⁷, or on an inverted V; a deceptive and an evaded cadence. A place counts under each kind shown there. Caplin's definition leaves out the kinds marked ✱ (*Cadence*, 2024: plagal, p. 24; codettas, pp. 38–39; a half cadence needs a root-position V triad, p. 102, and V⁷ there makes a dominant arrival, p. 187; inverted and leading-tone progressions, pp. 142–143), and DCML labels by Caplin's definitions, so at such a place no expert's cadence may be a difference of convention, where only DCML says where cadences are and the experts' chords give the progression.";

const FINE_NAMES: Readonly<Record<FineCadenceKind, string>> = {
  PAC: "PAC",
  Codetta: "codetta after a PAC",
  RootIAC: "IAC in root position",
  InvertedIAC: "IAC, V or I inverted",
  LeadingToneIAC: "IAC from vii°",
  Plagal: "plagal",
  HalfOnTriad: "HC on a V triad",
  HalfOnSeventh: "HC on V⁷",
  HalfOnInverted: "HC on an inverted V",
  Deceptive: "deceptive",
  Evaded: "evaded",
};

const DIFFER_EXPLANATION =
  "Places where the experts give different families of cadence, and how many of them the engine names: both (all of them), one, or neither.";

const DERIVATION_EXPLANATION =
  "A check of the derivation: for each expert who labels cadences, the cadences derived from the same expert's numerals beside the labelled ones, matched by family within a beat. The derived share says how many derived cadences the expert labels, the labelled share how many labelled cadences the derivation finds.";

const AGREEMENTS: Readonly<Record<CadenceAgreement, string>> = {
  Both: "both experts",
  OtherKind: "other kind",
  OneExpert: "one expert",
  OnlyExpert: "only expert",
};

const SOURCES: Readonly<Record<CadenceResult["source"], string>> = {
  Labelled: "labelled",
  Marked: "at a phrase mark",
  Derived: "derived",
};

const STANDINGS: Readonly<Record<CadenceStanding, string>> = {
  Preferred: "preferred",
  Named: "named, not preferred",
  OtherKind: "another kind only",
  SetAside: "set aside",
  NeverNamed: "never named",
};

type Kind = Readonly<{ kind: string; figures: readonly CadenceFigures[] }>;

/** The summary's sections on cadences, by kind of piece. */
export function cadenceSections(kinds: readonly Kind[]): readonly string[] {
  const hasDerivations = kinds.some(({ figures }) =>
    figures.some((each) => each.derivations.length > 0),
  );
  return [
    "## Cadences",
    CADENCE_EXPLANATION,
    "### At the experts' cadences",
    referenceTable(kinds),
    "### At the experts' authentic cadences, by kind",
    BY_KIND_EXPLANATION,
    referenceTable(kinds, byKind),
    "### Where the experts differ on a cadence",
    DIFFER_EXPLANATION,
    differTable(kinds),
    "### Cadences no expert gives",
    FALSE_EXPLANATION,
    falseTable(kinds),
    "### Cadences no expert gives, by finer kind",
    FINE_EXPLANATION,
    fineTable(kinds),
    ...(hasDerivations
      ? [
          "### Derived cadences beside labelled ones",
          DERIVATION_EXPLANATION,
          derivationTable(kinds),
        ]
      : []),
  ];
}

/**
 * The table of the experts' cadences, each kind's row giving the standings `standingsOf` reads from each cadence.
 * Without `standingsOf`, every kind and the family's standings.
 */
function referenceTable(
  kinds: readonly Kind[],
  standingsOf?: (result: CadenceResult) => CadenceResult,
): string {
  const rows = kinds.flatMap(({ kind, figures }) => {
    const all = figures.flatMap((each) => each.references);
    const results = standingsOf === undefined ? all : all.map(standingsOf);
    const cadences =
      standingsOf === undefined ? CADENCE_KINDS : KINDS_WITHIN_A_FAMILY;
    return (Object.keys(AGREEMENTS) as CadenceAgreement[]).flatMap(
      (agreement) =>
        cadences.flatMap((cadence) => {
          const row = results.filter(
            (each) => each.agreement === agreement && each.kind === cadence,
          );
          return row.length === 0
            ? []
            : [
                `| ${kind} | ${AGREEMENTS[agreement]} | ${cadence} | ${referenceCells(row)} |`,
              ];
        }),
    );
  });
  return [
    "| Kind | Experts | Cadence | Cadences | Named at the time | Named in hindsight | Preferred at the time | Preferred in hindsight | Dropped | Another kind only, at the time / in hindsight | Set aside, at the time / in hindsight | Never named, at the time / in hindsight |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

/** The cadence with its standings as the expert's own kind in place of its family's. */
const byKind = (result: CadenceResult): CadenceResult => ({
  ...result,
  atTheTime: result.kindAtTheTime,
  hindsight: result.kindInHindsight,
});

function referenceCells(results: readonly CadenceResult[]): string {
  const share = (isMet: (each: CadenceResult) => boolean) =>
    countShare(results.filter(isMet).length, results.length);
  const at =
    (moment: "atTheTime" | "hindsight", ...standings: CadenceStanding[]) =>
    (each: CadenceResult) =>
      standings.includes(each[moment]);
  const both = (standing: CadenceStanding) =>
    `${share(at("atTheTime", standing))} / ${share(at("hindsight", standing))}`;
  return [
    results.length,
    share(at("atTheTime", "Preferred", "Named")),
    share(at("hindsight", "Preferred", "Named")),
    share(at("atTheTime", "Preferred")),
    share(at("hindsight", "Preferred")),
    share(
      (each) =>
        at("atTheTime", "Preferred", "Named")(each) &&
        !at("hindsight", "Preferred", "Named")(each),
    ),
    both("OtherKind"),
    both("SetAside"),
    both("NeverNamed"),
  ].join(" | ");
}

function differTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) => {
    const places = figures.flatMap((each) => each.differences);
    if (places.length === 0) return [];
    const named = (isMet: (count: number, all: number) => boolean) =>
      (["atTheTime", "hindsight"] as const)
        .map((moment) =>
          countShare(
            places.filter((each) => isMet(each[moment], each.families.length))
              .length,
            places.length,
          ),
        )
        .join(" / ");
    return [
      `| ${kind} | ${places.length} | ${named((count, all) => count === all)} | ${named((count, all) => count > 0 && count < all)} | ${named((count) => count === 0)} |`,
    ];
  });
  return [
    "| Kind | Places | Both named, at the time / in hindsight | One named, at the time / in hindsight | Neither named, at the time / in hindsight |",
    "|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function falseTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) => {
    const minutes = figures.reduce((sum, each) => sum + each.minutes, 0);
    const at = figures.flatMap((each) => each.falseAtTheTime);
    const after = figures.flatMap((each) => each.falseInHindsight);
    return [undefined, ...CADENCE_KINDS].flatMap((cadence) => {
      const has =
        (kindsOf: (place: FalsePlace) => readonly CadenceKind[]) =>
        (place: FalsePlace) =>
          cadence === undefined
            ? kindsOf(place).length > 0
            : kindsOf(place).includes(cadence);
      const [then, now] = [
        at.filter(has((each) => each.kinds)),
        after.filter(has((each) => each.kinds)),
      ];
      if (cadence !== undefined && then.length + now.length === 0) return [];
      const perMinute = (count: number) =>
        minutes === 0 ? "–" : (count / minutes).toFixed(2);
      const pair = (kindsOf: (place: FalsePlace) => readonly CadenceKind[]) =>
        `${then.filter(has(kindsOf)).length} / ${now.filter(has(kindsOf)).length}`;
      return [
        `| ${kind} | ${cadence ?? "any"} | ${minutes.toFixed(1)} | ${then.length} | ${perMinute(then.length)} | ${now.length} | ${perMinute(now.length)} | ${pair((each) => each.mostLikely)} | ${pair((each) => each.onExpertChords)} |`,
      ];
    });
  });
  return [
    "| Kind | Cadence | Minutes | Places at the time | Per minute at the time | Places in hindsight | Per minute in hindsight | Most likely, at the time / in hindsight | On the experts' chords, at the time / in hindsight |",
    "|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function fineTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) => {
    const at = figures.flatMap((each) => each.falseAtTheTime);
    const after = figures.flatMap((each) => each.falseInHindsight);
    return FINE_CADENCE_KINDS.flatMap((fine) => {
      const count = (
        places: readonly FalsePlace[],
        kindsOf: (place: FalsePlace) => readonly FineCadenceKind[],
      ) => places.filter((place) => kindsOf(place).includes(fine)).length;
      const cells = [
        count(at, (each) => each.fineKinds),
        count(after, (each) => each.fineKinds),
        `${count(at, (each) => each.mostLikelyFineKinds)} / ${count(after, (each) => each.mostLikelyFineKinds)}`,
      ];
      if (cells[0] === 0 && cells[1] === 0) return [];
      const mark = KINDS_CAPLIN_LEAVES_OUT.has(fine) ? " ✱" : "";
      return [
        `| ${kind} | ${FINE_NAMES[fine]}${mark} | ${cells.join(" | ")} |`,
      ];
    });
  });
  return [
    "| Kind | Cadence | Places at the time | Places in hindsight | Most likely, at the time / in hindsight |",
    "|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function derivationTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) => {
    const all = figures.flatMap((each) => each.derivations);
    const experts = [...new Set(all.map((each) => each.expert))];
    return experts.map((expert) => {
      const mine = all.filter((each) => each.expert === expert);
      const sum = (
        field: "labelled" | "derived" | "derivedLabelled" | "labelledDerived",
      ) => mine.reduce((total, each) => total + each[field], 0);
      return `| ${kind} | ${expert} | ${sum("labelled")} | ${sum("derived")} | ${countShare(sum("derivedLabelled"), sum("derived"))} | ${countShare(sum("labelledDerived"), sum("labelled"))} |`;
    });
  });
  return [
    "| Kind | Expert | Labelled | Derived | Derived at a labelled cadence | Labelled cadences derived |",
    "|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

/** A piece's cadences as lines: each expert's cadence, then the places the experts differ, then the cadences no expert gives. */
export function cadenceLines(figures: CadenceFigures): readonly string[] {
  return [
    "### At the experts' cadences",
    lines(figures.references.map(referenceLine)),
    "### Where the experts differ on a cadence",
    lines(figures.differences.map(differLine)),
    "### Cadences no expert gives, in hindsight",
    lines(figures.falseInHindsight.map(falseLine)),
    "### Cadences no expert gives, at the time",
    lines(figures.falseAtTheTime.map(falseLine)),
  ];
}

function referenceLine(result: CadenceResult): string {
  const asKind = KINDS_WITHIN_A_FAMILY.includes(result.kind)
    ? ` As ${anOf(result.kind)}: at the time ${STANDINGS[result.kindAtTheTime]}; in hindsight ${STANDINGS[result.kindInHindsight]}.`
    : "";
  return `- ${result.where}: ${result.kind} in ${result.key} (${result.expert}, ${SOURCES[result.source]}; ${AGREEMENTS[result.agreement]}): at the time ${STANDINGS[result.atTheTime]}; in hindsight ${STANDINGS[result.hindsight]}.${asKind}`;
}

const anOf = (kind: CadenceKind) =>
  `${kind.startsWith("I") ? "an" : "a"} ${kind}`;

function differLine(place: DifferPlace): string {
  return `- ${place.where}: ${place.families.join(" or ").toLowerCase()}; named at the time ${place.atTheTime} of ${place.families.length}, in hindsight ${place.hindsight}.`;
}

function falseLine(place: FalsePlace): string {
  const extra = [
    place.mostLikely.length > 0
      ? `most likely ${place.mostLikely.join(", ")}`
      : "",
    place.onExpertChords.length > 0
      ? `on the experts' chords ${place.onExpertChords.join(", ")}`
      : "",
  ].filter(Boolean);
  return `- ${place.where}: ${place.kinds.join(", ")}${extra.length > 0 ? ` (${extra.join("; ")})` : ""}.`;
}

const lines = (all: readonly string[]) =>
  all.length === 0 ? "None." : all.join("\n");

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;
