/** Writes as Markdown, for one piece, the places where the engine prefers the experts' chord over another bass, with where the experts' bass stands among the engine's. */

import {
  type ScreenLink,
  screenSuffixOf,
} from "../references/screen-passage.ts";
import type { BassPartingFigures } from "./bass-parting-figures.ts";
import type { PlacedBassPartingPlace } from "./bass-parting-places.ts";
import { NO_MEMBER } from "./bass-parting-words.ts";
import type { BassParting } from "./bass-partings.ts";
import { BASS_STANDINGS, type BassStanding } from "./bass-standing.ts";

const STANDING_WORDS: Record<BassStanding, string> = {
  NeverOpened: "never opened",
  SetAside: "set aside",
  RankedBehind: "offered behind",
  MissingMember: "without that member",
  Taken: "taken but kept over another member",
};

const MEMBER_NAMES = ["root", "third", "fifth", "seventh"];

/** One piece's section: what it lists, the counts by standing, and a line per place. */
export function bassPartingSection(
  piece: Readonly<{
    experts: number;
    bassPartings: BassPartingFigures;
    bassPartingPlaces: readonly PlacedBassPartingPlace[];
  }>,
  screen: ScreenLink,
): readonly string[] {
  const isShared = piece.experts > 1;
  const owner = isShared ? "experts'" : "expert's";
  const naming = isShared ? "both experts name" : "the expert names";
  const lines = piece.bassPartingPlaces.map(
    (each) =>
      bassPartingLine(each, naming) + screenSuffixOf(screen, each.where),
  );
  return [
    `## Where the engine prefers the ${owner} chord over another bass`,
    `Every place where ${naming} a chord with a member in the bass, and the engine prefers that chord in hindsight but has another member in the bass, or none. Each line says what the engine has in the bass and where a bass on the ${owner} note stands among the engine's: never opened, set aside, offered behind its bass, or missing because its chord lacks that member, then the places where the engine does take that note but keeps the chord over another member. The longest places come first within each.`,
    bassPartingCountWords(piece.bassPartings),
    lines.length === 0 ? "None." : lines.join("\n"),
  ];
}

/** Says how much time the experts name a chord and its bass, how much of it the engine has the same bass for, and how many places are in each standing. */
export function bassPartingCountWords(figures: BassPartingFigures): string {
  const whole = (time: number) => Number(time.toFixed(2));
  const places = BASS_STANDINGS.map(
    (standing) => `${figures.places[standing]} ${STANDING_WORDS[standing]}`,
  );
  return `Whole notes over a chord and its bass: ${whole(figures.shared)}, in ${whole(figures.preferred)} of which the engine prefers the chord and in ${whole(figures.sameBass)} has the same bass. Places: ${places.join(", ")}.`;
}

/** One place as a readable line, given who names the reading ("both experts name", "the expert names"). */
export function bassPartingLine(
  place: PlacedBassPartingPlace,
  naming: string,
): string {
  const length = Number((place.end - place.onset).toFixed(2));
  const [first] = place.parts;
  const readings = readingsOf(place.parts).join(", then ");
  return first === undefined
    ? ""
    : `- ${place.where}, ${length} whole notes: ${naming} ${readings}, over ${first.expertBass}; ${engineWords(first)}.`;
}

function readingsOf(parts: readonly BassParting[]): readonly string[] {
  return parts
    .map((part) => part.reading)
    .filter((reading, index, all) => reading !== all[index - 1]);
}

function engineWords(part: BassParting): string {
  const over =
    part.engineMember === NO_MEMBER
      ? "with no member in the bass"
      : `over ${part.engineMember}`;
  if (part.standing === "Taken")
    return `the engine takes ${part.engineBass} as the bass but keeps the chord ${over}`;
  const bass =
    part.engineBass === undefined
      ? "taking no bass note"
      : `with ${part.engineBass} as the bass`;
  return `the engine hears the chord ${over}, ${bass}, ${standingClause(part)}`;
}

function standingClause(part: BassParting): string {
  const note = `a bass on ${part.expertBass}`;
  switch (part.standing) {
    case "NeverOpened":
      return `and ${note} is never opened`;
    case "SetAside":
      return `and ${note} is set aside`;
    case "RankedBehind":
      return `and ${note} is offered behind it`;
    default:
      return `and its chord has no ${MEMBER_NAMES[part.expertMember]} to put in the bass`;
  }
}
