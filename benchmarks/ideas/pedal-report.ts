/** Writes as Markdown what the engine does with the experts' pedal points: tables by kind of piece for the summary, and a line per pedal for a piece's report. */
import type {
  PedalAgreement,
  PedalFigures,
  PedalResult,
} from "./pedal-figures.ts";
import type { PedalStanding } from "./pedal-standing.ts";

/** Says in sentences where the experts' pedals come from and what the tables count. */
export const PEDAL_EXPLANATION =
  "A pedal point is a single tone held while the chords around it change, itself decorated by the chords above it (Burstein & Straus, p. 286); it may be struck again (Kostka, Payne & Almén, p. 210). DT and Gotham mark pedals with `Pedal:` lines in their analyses, and DCML's annotators in the `pedal` column of their own harmonies tables, which give the pedal's numeral in the local key. Both experts: the other expert marks a pedal on the same pitch class over part of the same music, counted once; one expert: the other marks none there; only expert: the piece has one analysis. Named: live pedals the engine names on the pedal's pitch class sound over more than half of the music the pedal decorates. A pedal tone is a tone outside the chords above it (Kostka, Payne & Almén, p. 210), and a pedal begins and ends within the tonic or dominant chord (Burstein & Straus, p. 286), so the music it decorates is where the expert's own chords, read as triads, leave its pitch class out, or the whole pedal where they never do; more of it than not is asked. In part: live pedals sound within the pedal over half of that music or less; held harmony: no such pedal, but a live harmony held there has the pedal's pitch class as its root, preferred where the engine's likeliest way of hearing takes it; set aside: such a pedal is unlikely or closed; never named: neither. At the time is a measure after the pedal ends, in hindsight after the whole piece. Shares are of the pedals in the row. Held throughout: the expert's own chords, read as triads, hold the pedal's pitch class over the whole pedal, so by Kostka, Payne & Almén's definition it never becomes a tone outside the harmony and is a pedal six-four or a chord held over its bass rather than a pedal point (pp. 139–140, 210); the engine names a pedal point only where a chord leaves the pedal out, so not naming these is a difference of convention, and they are still counted in the other columns.";

const FALSE_EXPLANATION =
  "Places where a live pedal begins, in hindsight, on a pitch class no expert holds as a pedal over that music, counted per minute of the music at its written tempo.";

const AGREEMENTS: Readonly<Record<PedalAgreement, string>> = {
  Both: "both experts",
  OneExpert: "one expert",
  OnlyExpert: "only expert",
};

const STANDINGS: Readonly<Record<PedalStanding, string>> = {
  Named: "named",
  Partly: "named over half or less of it",
  HeldPreferred: "held harmony preferred",
  HeldOffered: "held harmony offered, not preferred",
  SetAside: "set aside",
  NeverNamed: "never named",
};

type Kind = Readonly<{ kind: string; figures: readonly PedalFigures[] }>;

/** The summary's section on pedal points, by kind of piece. */
export function pedalSection(kinds: readonly Kind[]): readonly string[] {
  return [
    "## Pedal points",
    PEDAL_EXPLANATION,
    referenceTable(kinds),
    "### Pedals no expert marks",
    FALSE_EXPLANATION,
    falseTable(kinds),
  ];
}

function referenceTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) =>
    (Object.keys(AGREEMENTS) as PedalAgreement[]).flatMap((agreement) => {
      const pedals = figures
        .flatMap((each) => each.references)
        .filter((each) => each.agreement === agreement);
      return pedals.length === 0
        ? []
        : [`| ${kind} | ${AGREEMENTS[agreement]} | ${cellsOf(pedals)} |`];
    }),
  );
  return [
    "| Kind | Experts | Pedals | Named at the time | Named in hindsight | Named in part, at the time / in hindsight | Held harmony preferred, at the time / in hindsight | Held harmony offered, not preferred, at the time / in hindsight | Set aside, at the time / in hindsight | Never named, at the time / in hindsight | Held throughout by the expert's chords | Of those, not named in hindsight |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function cellsOf(pedals: readonly PedalResult[]): string {
  const share = (moment: "atTheTime" | "hindsight", standing: PedalStanding) =>
    countShare(
      pedals.filter((each) => each[moment] === standing).length,
      pedals.length,
    );
  const both = (standing: PedalStanding) =>
    `${share("atTheTime", standing)} / ${share("hindsight", standing)}`;
  return [
    pedals.length,
    share("atTheTime", "Named"),
    share("hindsight", "Named"),
    both("Partly"),
    both("HeldPreferred"),
    both("HeldOffered"),
    both("SetAside"),
    both("NeverNamed"),
    countShare(
      pedals.filter((each) => each.isHeldThroughout).length,
      pedals.length,
    ),
    pedals.filter((each) => each.isHeldThroughout && each.hindsight !== "Named")
      .length,
  ].join(" | ");
}

function falseTable(kinds: readonly Kind[]): string {
  const rows = kinds.map(({ kind, figures }) => {
    const minutes = figures.reduce((sum, each) => sum + each.minutes, 0);
    const places = figures.reduce(
      (sum, each) => sum + each.falseInHindsight.length,
      0,
    );
    const perMinute = minutes === 0 ? "–" : (places / minutes).toFixed(2);
    return `| ${kind} | ${minutes.toFixed(1)} | ${places} | ${perMinute} |`;
  });
  return [
    "| Kind | Minutes | Places, in hindsight | Per minute |",
    "|---|---|---|---|",
    ...rows,
  ].join("\n");
}

/** A piece's pedals as lines: each expert's pedal, then where the engine names pedals no expert marks. */
export function pedalLines(figures: PedalFigures): readonly string[] {
  return [
    figures.references.length === 0
      ? "No expert marks a pedal point here."
      : figures.references
          .map(
            (each) =>
              `- ${each.where} (${each.expert}; ${AGREEMENTS[each.agreement]}${each.isHeldThroughout ? "; held throughout by the expert's chords" : ""}): at the time ${STANDINGS[each.atTheTime]}; in hindsight ${STANDINGS[each.hindsight]}.`,
          )
          .join("\n"),
    `Pedals no expert marks, in hindsight: ${figures.falseInHindsight.length === 0 ? "none" : figures.falseInHindsight.join(", ")}.`,
  ];
}

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;
