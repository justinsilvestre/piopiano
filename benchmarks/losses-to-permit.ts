/**
 * Sorts a run's losses of readings two experts share by where they arose, and writes, as Markdown,
 * those that may be entered in the list of permitted losses: the ones lost outside the layer the change works on
 * while the readings they rest on stand as before or better.
 */
import type { MeasuredLayer } from "./layer-grounds.ts";
import type { Grounds } from "./loss-grounds.ts";
import { permittedLossOf } from "./permitted-losses.ts";
import type { PlaceChange } from "./place-changes.ts";

export type GroundedPlace = Readonly<{ place: PlaceChange; grounds: Grounds }>;

/** `Own`: in the layer the change works on. `Follows`: a reading it rests on was lost or weakened there too. `Unknown`: its grounds cannot be told. */
type Arising = "Own" | "Follows" | "Unknown" | "Elsewhere";

/** `worksOn` is the layer the change works on, if given, and `lostIn` the commit the after run is of, if known. */
export function lossesToPermitSection(
  grounded: readonly GroundedPlace[],
  worksOn: MeasuredLayer | undefined,
  lostIn: string,
): string {
  const lost = grounded.filter(
    ({ place }) => place.isShared && place.change === "Lost",
  );
  const count = (arising: Arising) =>
    lost.filter((each) => arisingOf(each, worksOn) === arising).length;
  const entries = lost
    .filter((each) => arisingOf(each, worksOn) === "Elsewhere")
    .map(({ place }) => permittedLossOf(place, lostIn));
  return [
    "## Where the shared losses arose",
    worksOn === undefined
      ? "The layer the change works on was not given (`--works-on`), so no loss is counted as being in it."
      : [],
    [
      worksOn === undefined
        ? []
        : `- In the layer the change works on (${worksOn.toLowerCase()}), each to be traced to the rule that lost it: ${count("Own")}`,
      `- In another layer, where a reading it rests on was lost or weakened too: ${count("Follows")}`,
      `- In another layer, with its grounds unchanged or better: ${count("Elsewhere")}`,
      `- Grounds not known: ${count("Unknown")}`,
    ]
      .flat()
      .join("\n"),
    "The losses in another layer with their grounds unchanged or better, as entries for the list of permitted losses. Fill in `note`, and `lostIn` where it is empty:",
    `\`\`\`json\n${JSON.stringify(entries, undefined, 2)}\n\`\`\``,
  ]
    .flat()
    .join("\n\n");
}

function arisingOf(
  { place, grounds }: GroundedPlace,
  worksOn: MeasuredLayer | undefined,
): Arising {
  if (place.layer === worksOn) return "Own";
  if (grounds.kind === "Worse") return "Follows";
  if (grounds.kind === "Unknown") return "Unknown";
  return "Elsewhere";
}
