/** The screens of the app and the URL paths that reach them. */
import { range, words } from "#core/basics.ts";
import * as Facets from "#state/library/facets.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import * as Sort from "#state/library/sort.ts";
import type { Request as ScalesRequest } from "#state/scales/request.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

/**
 * `ScalesExerciseRoute` plays scales and arpeggios from memory; `ScaleItemRoute` opens one, named by its id, with its score.
 * `HarmonicAnalysisRoute` shows the prepared example of the analysis screen, and `PieceAnalysisRoute` the analysis of a piece, named by its id.
 */
export type Route =
  | { kind: "HomeRoute" }
  | ({ kind: "LibraryRoute" } & LibraryQuery)
  | { kind: "CollectionRoute"; id: string; query: LibraryQuery }
  | { kind: "PieceRoute"; value: string }
  | { kind: "SettingsRoute" }
  | { kind: "SightReadingRoute" }
  | { kind: "ExerciseRoute" }
  | { kind: "ExerciseSamplesRoute" }
  | { kind: "ScalesRoute" }
  | { kind: "ScalesExerciseRoute"; value: ScalesRequest }
  | { kind: "ScaleItemRoute"; value: string }
  | { kind: "ScalesSamplesRoute" }
  | { kind: "HarmonicAnalysisRoute"; passage?: PassagePlace }
  | { kind: "PieceAnalysisRoute"; value: string }
  | { kind: "NotFoundRoute" };

/** A passage prepared for the analysis screen in development, by its name, and the measure and beat to open it at, if given. */
export type PassagePlace = Readonly<{
  name: string;
  measure: number | undefined;
  beat: number | undefined;
}>;

/**
 * What the library shows: the chosen chips and search, the sort, and whether the list shows collections or pieces.
 * A collection's page reads the same query but has no Pieces facet and no choice of view.
 */
export type LibraryQuery = Readonly<{
  selection: Facets.Selection;
  sort: Sort.Sort;
  view: ListView;
}>;

export type ListView = "CollectionsView" | "PiecesView";

/** Nothing chosen, in the order of the set, shown as collections. */
export const defaultQuery: LibraryQuery = {
  selection: Facets.none,
  sort: "SetOrder",
  view: "CollectionsView",
};

export function fromUrl(url: URL): Route {
  const params = readParameters(url.search.slice(1));
  return (
    routeOfSegments(readSegments(url.pathname), params) ?? {
      kind: "NotFoundRoute",
    }
  );
}

/** The absolute path that leads to a route. */
export function toPath(route: Route): string {
  switch (route.kind) {
    case "HomeRoute":
      return "/";
    case "LibraryRoute":
      return `/library${toQuery(queryParameters(route))}`;
    case "CollectionRoute":
      return `/collection/${route.id}${toQuery(queryParameters(route.query))}`;
    case "PieceRoute":
      return `/piece/${route.value}`;
    case "SettingsRoute":
      return "/settings";
    case "SightReadingRoute":
      return "/sight-reading";
    case "ExerciseRoute":
      return "/sight-reading/exercise";
    case "ExerciseSamplesRoute":
      return "/dev/exercises";
    case "ScalesRoute":
      return "/scales";
    case "ScalesExerciseRoute":
      return scalesExercisePath(route.value);
    case "ScaleItemRoute":
      return `/scales/item/${encodeURIComponent(route.value)}`;
    case "ScalesSamplesRoute":
      return "/dev/scales";
    case "HarmonicAnalysisRoute":
      return `/analysis${toQuery(passageParameters(route.passage))}`;
    case "PieceAnalysisRoute":
      return `/piece/${route.value}/analysis`;
    case "NotFoundRoute":
      return "/not-found";
  }
}

function scalesExercisePath(request: ScalesRequest): string {
  switch (request.kind) {
    case "LevelCheck":
      return "/scales/check";
    case "PlayItem":
      return `/scales/play/${encodeURIComponent(request.value)}`;
    case "Practice":
      return `/scales/practice/${encodeURIComponent(request.value)}`;
  }
}

type Parameters = ReadonlyMap<string, readonly string[]>;

function routeOfSegments(
  segments: readonly string[],
  params: Parameters,
): Route | undefined {
  const [first, second, third] = segments;
  switch (segments.length) {
    case 0:
      return { kind: "HomeRoute" };
    case 1:
      return oneSegmentRoute(first as string, params);
    case 2:
      return twoSegmentRoute(first as string, second as string, params);
    case 3:
      return threeSegmentRoute(first, second, third as string);
    default:
      return undefined;
  }
}

function oneSegmentRoute(first: string, params: Parameters): Route | undefined {
  switch (first) {
    case "library":
      return { kind: "LibraryRoute", ...queryOf(params) };
    case "settings":
      return { kind: "SettingsRoute" };
    case "sight-reading":
      return { kind: "SightReadingRoute" };
    case "scales":
      return { kind: "ScalesRoute" };
    case "analysis":
      return analysisRouteOf(params);
    default:
      return undefined;
  }
}

function twoSegmentRoute(
  first: string,
  second: string,
  params: Parameters,
): Route | undefined {
  if (first === "collection")
    return { kind: "CollectionRoute", id: second, query: queryOf(params) };
  if (first === "piece") return { kind: "PieceRoute", value: second };
  if (first === "sight-reading" && second === "exercise")
    return { kind: "ExerciseRoute" };
  if (first === "dev" && second === "exercises")
    return { kind: "ExerciseSamplesRoute" };
  if (first === "dev" && second === "scales")
    return { kind: "ScalesSamplesRoute" };
  if (first === "scales" && second === "check")
    return { kind: "ScalesExerciseRoute", value: { kind: "LevelCheck" } };
  return undefined;
}

function threeSegmentRoute(
  first: string | undefined,
  second: string | undefined,
  third: string,
): Route | undefined {
  if (first === "piece" && second !== undefined && third === "analysis")
    return { kind: "PieceAnalysisRoute", value: second };
  if (first !== "scales") return undefined;
  const itemId = percentDecode(third);
  if (itemId === undefined) return undefined;
  switch (second) {
    case "play":
      return {
        kind: "ScalesExerciseRoute",
        value: { kind: "PlayItem", value: itemId },
      };
    case "practice":
      return {
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: itemId },
      };
    case "item":
      return { kind: "ScaleItemRoute", value: itemId };
    default:
      return undefined;
  }
}

/** The path split at its slashes, without the empty piece before the first and after the last. */
function readSegments(path: string): string[] {
  const segments = path.split("/");
  if (segments[0] === "") segments.shift();
  if (segments[segments.length - 1] === "") segments.pop();
  return segments;
}

/** The parameters of a query by name, each with its values in order. A parameter that cannot be decoded is left out. */
function readParameters(query: string): Parameters {
  const params = new Map<string, string[]>();
  for (const pair of query.split("&")) {
    const parts = pair.split("=");
    if (parts.length !== 2) continue;
    const key = percentDecode(parts[0] as string);
    const value = percentDecode(parts[1] as string);
    if (key === undefined || value === undefined) continue;
    params.set(key, [...(params.get(key) ?? []), value]);
  }
  return params;
}

function percentDecode(text: string): string | undefined {
  try {
    return decodeURIComponent(text);
  } catch {
    return undefined;
  }
}

function analysisRouteOf(params: Parameters): Route {
  const name = onlyValue(params, "passage");
  if (name === undefined) return { kind: "HarmonicAnalysisRoute" };
  const numberOf = (key: string) => {
    const value = Number(onlyValue(params, key));
    return Number.isFinite(value) && onlyValue(params, key) !== undefined
      ? value
      : undefined;
  };
  return {
    kind: "HarmonicAnalysisRoute",
    passage: { name, measure: numberOf("measure"), beat: numberOf("beat") },
  };
}

function passageParameters(
  passage: PassagePlace | undefined,
): readonly QueryParameter[] {
  if (passage === undefined) return [];
  const { name, measure, beat } = passage;
  return [
    ["passage", name] as const,
    ...(measure === undefined ? [] : [["measure", String(measure)] as const]),
    ...(beat === undefined ? [] : [["beat", String(beat)] as const]),
  ];
}

function onlyValue(params: Parameters, name: string): string | undefined {
  const values = params.get(name);
  return values?.length === 1 ? values[0] : undefined;
}

type QueryParameter = readonly [string, string];

function toQuery(parameters: readonly QueryParameter[]): string {
  if (parameters.length === 0) return "";
  return `?${parameters
    .map(
      ([name, value]) =>
        `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    )
    .join("&")}`;
}

/** The parameters of a query, in a fixed order, leaving out whatever is not chosen. */
function queryParameters({
  selection,
  sort,
  view,
}: LibraryQuery): QueryParameter[] {
  const parameters: (QueryParameter | undefined)[] = [
    selection.source === undefined
      ? undefined
      : ["pieces", sourceSlug(selection.source)],
    selection.grade === undefined
      ? undefined
      : ["grade", gradeSlug(selection.grade)],
    selection.leaveOutHarderPassages ? ["harder", "leave-out"] : undefined,
    selection.period === undefined
      ? undefined
      : ["period", slug(Period.label(selection.period))],
    selection.genre === undefined
      ? undefined
      : ["genre", slug(Genre.label(selection.genre))],
    selection.composer === undefined
      ? undefined
      : ["composer", selection.composer],
    sort !== "SetOrder" ? ["sort", sortSlug(sort)] : undefined,
    view === "PiecesView" ? ["view", "pieces"] : undefined,
    selection.search !== "" ? ["q", selection.search] : undefined,
  ];
  return parameters.filter(
    (parameter): parameter is QueryParameter => parameter !== undefined,
  );
}

function queryOf(params: Parameters): LibraryQuery {
  return {
    selection: selectionOf(params),
    sort: oneOf(params, "sort", sortSlug, Sort.all) ?? "SetOrder",
    view:
      oneOf<ListView>(params, "view", () => "pieces", ["PiecesView"]) ??
      "CollectionsView",
  };
}

function selectionOf(params: Parameters): Facets.Selection {
  return {
    source: oneOf(params, "pieces", sourceSlug, ["Yours", "BuiltIn"]),
    grade: oneOf(params, "grade", gradeSlug, range(0, PieceGrade.beyond)),
    period: oneOf(
      params,
      "period",
      (period) => slug(Period.label(period)),
      Period.all,
    ),
    genre: oneOf(
      params,
      "genre",
      (genre) => slug(Genre.label(genre)),
      Genre.all,
    ),
    composer: onlyValue(params, "composer"),
    search: onlyValue(params, "q") ?? "",
    leaveOutHarderPassages:
      oneOf(params, "harder", () => "leave-out", [true]) ?? false,
  };
}

/** Reads a parameter whose value is the slug of one of the given choices. */
function oneOf<T>(
  params: Parameters,
  name: string,
  toSlug: (choice: T) => string,
  choices: readonly T[],
): T | undefined {
  const value = onlyValue(params, name);
  return value === undefined
    ? undefined
    : choices.find((choice) => toSlug(choice) === value);
}

function sourceSlug(source: Facets.Source): string {
  return source === "Yours" ? "yours" : "built-in";
}

function gradeSlug(grade: number): string {
  if (grade <= 0) return "initial";
  if (grade >= PieceGrade.beyond) return "beyond";
  return String(grade);
}

function sortSlug(sort: Sort.Sort): string {
  switch (sort) {
    case "SetOrder":
      return "set";
    case "RecentlyPracticed":
      return "practiced";
    case "RecentlyOpened":
      return "opened";
    case "BestScores":
      return "best";
    case "Grade":
      return "grade";
    case "Title":
      return "title";
    case "Composer":
      return "composer";
  }
}

/** A label as it appears in a URL: "Film and game" becomes "film-and-game". */
function slug(label: string): string {
  return words(label.toLowerCase()).join("-");
}
