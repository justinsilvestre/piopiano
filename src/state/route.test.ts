import type { Selection, Source } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import type { LibraryQuery, Route as RouteType } from "#state/route.ts";
import * as Route from "#state/route.ts";

function routeOf(path: string): RouteType {
  return Route.fromUrl(new URL(`https://piopiano.test${path}`));
}

function roundTrip(route: RouteType): RouteType {
  return routeOf(Route.toPath(route));
}

const defaultQuery: LibraryQuery = Route.defaultQuery;

function libraryGrade(route: RouteType): number | undefined {
  return route.kind === "LibraryRoute" ? route.selection.grade : undefined;
}

function withGrade(grade: number, query: LibraryQuery): LibraryQuery {
  return { ...query, selection: { ...query.selection, grade } };
}

function withGradeRoute(grade: number, route: RouteType): RouteType {
  return route.kind === "LibraryRoute"
    ? { kind: "LibraryRoute", ...withGrade(grade, route) }
    : route;
}

function withSource(source: Source): LibraryQuery {
  const selection: Selection = { ...Facets.none, source };
  return { ...defaultQuery, selection };
}

const everything: LibraryQuery = {
  selection: {
    source: "Yours",
    grade: 3,
    period: "ClassicalPeriod",
    genre: "FilmAndGame",
    composer: "Bach, J.S. & Sons/Co?",
    search: "minuet in g#",
    leaveOutHarderPassages: true,
  },
  sort: "BestScores",
  view: "PiecesView",
};

describe("Route", () => {
  describe("when reading a library path", () => {
    it("reads the root as Home", () => {
      expect(routeOf("/")).toEqual({ kind: "HomeRoute" });
    });

    it("reads the library with nothing chosen", () => {
      expect(routeOf("/library")).toEqual({
        kind: "LibraryRoute",
        ...Route.defaultQuery,
      });
    });

    it("reads a chosen grade", () => {
      expect(libraryGrade(routeOf("/library?grade=4"))).toEqual(4);
    });

    it("reads the Initial grade", () => {
      expect(libraryGrade(routeOf("/library?grade=initial"))).toEqual(0);
    });

    it("ignores a grade it does not know", () => {
      expect(libraryGrade(routeOf("/library?grade=12"))).toEqual(undefined);
    });

    it("reads a collection with chips", () => {
      expect(routeOf("/collection/burgmuller?grade=2")).toEqual({
        kind: "CollectionRoute",
        id: "burgmuller",
        query: withGrade(2, Route.defaultQuery),
      });
    });

    it("reads a collection with nothing chosen", () => {
      expect(routeOf("/collection/burgmuller")).toEqual({
        kind: "CollectionRoute",
        id: "burgmuller",
        query: Route.defaultQuery,
      });
    });
  });

  describe("when building a library path", () => {
    it("leaves out everything not chosen", () => {
      expect(
        Route.toPath({ kind: "LibraryRoute", ...Route.defaultQuery }),
      ).toEqual("/library");
    });

    it("names a chosen grade and sort", () => {
      expect(
        Route.toPath(
          withGradeRoute(0, {
            kind: "LibraryRoute",
            ...{ ...defaultQuery, sort: "Title" },
          }),
        ),
      ).toEqual("/library?grade=initial&sort=title");
    });

    it("leads back to Home", () => {
      expect(roundTrip({ kind: "HomeRoute" })).toEqual({ kind: "HomeRoute" });
    });

    it("leads back to the library with every chip, the sort, the view, and the search", () => {
      expect(roundTrip({ kind: "LibraryRoute", ...everything })).toEqual({
        kind: "LibraryRoute",
        ...everything,
      });
    });

    it("leads back to a collection with its chips", () => {
      expect(
        roundTrip({ kind: "CollectionRoute", id: "c", query: everything }),
      ).toEqual({ kind: "CollectionRoute", id: "c", query: everything });
    });

    it("leads back to the library with the Built in chip", () => {
      expect(
        roundTrip({ kind: "LibraryRoute", ...withSource("BuiltIn") }),
      ).toEqual({ kind: "LibraryRoute", ...withSource("BuiltIn") });
    });

    it("leads back to the library with a grade beyond Grade 8", () => {
      expect(
        roundTrip({
          kind: "LibraryRoute",
          ...withGrade(9, Route.defaultQuery),
        }),
      ).toEqual({ kind: "LibraryRoute", ...withGrade(9, Route.defaultQuery) });
    });
  });

  describe("when building a collection path", () => {
    it("leads back to a collection", () => {
      expect(
        roundTrip({
          kind: "CollectionRoute",
          id: "abc",
          query: Route.defaultQuery,
        }),
      ).toEqual({
        kind: "CollectionRoute",
        id: "abc",
        query: Route.defaultQuery,
      });
    });
  });

  describe("when reading a scales path", () => {
    it("reads the scales home", () => {
      expect(routeOf("/scales")).toEqual({ kind: "ScalesRoute" });
    });

    it("reads the scales level check", () => {
      expect(routeOf("/scales/check")).toEqual({
        kind: "ScalesExerciseRoute",
        value: { kind: "LevelCheck" },
      });
    });

    it("reads an item to play from memory", () => {
      expect(routeOf("/scales/play/scale.c-major.right.1-octave")).toEqual({
        kind: "ScalesExerciseRoute",
        value: { kind: "PlayItem", value: "scale.c-major.right.1-octave" },
      });
    });

    it("reads an item to practice from memory", () => {
      expect(routeOf("/scales/practice/scale.c-major.right.1-octave")).toEqual({
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: "scale.c-major.right.1-octave" },
      });
    });

    it("reads an item to open with its score", () => {
      expect(routeOf("/scales/item/scale.c-major.right.1-octave")).toEqual({
        kind: "ScaleItemRoute",
        value: "scale.c-major.right.1-octave",
      });
    });

    it("reads the scales samples", () => {
      expect(routeOf("/dev/scales")).toEqual({ kind: "ScalesSamplesRoute" });
    });

    it("reads the harmonic analysis", () => {
      expect(routeOf("/analysis")).toEqual({ kind: "HarmonicAnalysisRoute" });
    });

    it("reads a prepared passage of the harmonic analysis, with the place to open it at", () => {
      expect(routeOf("/analysis?passage=WoO_64&measure=2&beat=1.5")).toEqual({
        kind: "HarmonicAnalysisRoute",
        passage: { name: "WoO_64", measure: 2, beat: 1.5 },
      });
    });

    it("reads the harmonic analysis of a piece", () => {
      expect(routeOf("/piece/abc/analysis")).toEqual({
        kind: "PieceAnalysisRoute",
        value: "abc",
      });
    });

    it("reads a prepared passage without a place", () => {
      expect(routeOf("/analysis?passage=WoO_64")).toEqual({
        kind: "HarmonicAnalysisRoute",
        passage: { name: "WoO_64", measure: undefined, beat: undefined },
      });
    });
  });

  describe("when building a path", () => {
    it("leads back to the scales home", () => {
      expect(roundTrip({ kind: "ScalesRoute" })).toEqual({
        kind: "ScalesRoute",
      });
    });

    it("leads back to the scales level check", () => {
      const route: RouteType = {
        kind: "ScalesExerciseRoute",
        value: { kind: "LevelCheck" },
      };
      expect(roundTrip(route)).toEqual(route);
    });

    it("leads back to an item to play, whatever characters its id holds", () => {
      const route: RouteType = {
        kind: "ScalesExerciseRoute",
        value: { kind: "PlayItem", value: "scale.f#/b minor" },
      };
      expect(roundTrip(route)).toEqual(route);
    });

    it("leads back to an item to practice, whatever characters its id holds", () => {
      const route: RouteType = {
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: "scale.f#/b minor" },
      };
      expect(roundTrip(route)).toEqual(route);
    });

    it("leads back to an item to open, whatever characters its id holds", () => {
      const route: RouteType = {
        kind: "ScaleItemRoute",
        value: "scale.f#/b minor",
      };
      expect(roundTrip(route)).toEqual(route);
    });

    it("leads back to the scales samples", () => {
      expect(roundTrip({ kind: "ScalesSamplesRoute" })).toEqual({
        kind: "ScalesSamplesRoute",
      });
    });

    it("leads back to a prepared passage of the harmonic analysis", () => {
      const route = {
        kind: "HarmonicAnalysisRoute",
        passage: { name: "WoO_64", measure: 2, beat: 1 },
      } as const;
      expect(roundTrip(route)).toEqual(route);
    });

    it("leads back to the harmonic analysis", () => {
      expect(roundTrip({ kind: "HarmonicAnalysisRoute" })).toEqual({
        kind: "HarmonicAnalysisRoute",
      });
    });

    it("leads back to the harmonic analysis of a piece", () => {
      expect(roundTrip({ kind: "PieceAnalysisRoute", value: "abc" })).toEqual({
        kind: "PieceAnalysisRoute",
        value: "abc",
      });
    });

    it("leads back to a piece", () => {
      expect(roundTrip({ kind: "PieceRoute", value: "abc" })).toEqual({
        kind: "PieceRoute",
        value: "abc",
      });
    });

    it("leads back to the sight-reading exercise", () => {
      expect(roundTrip({ kind: "ExerciseRoute" })).toEqual({
        kind: "ExerciseRoute",
      });
    });
  });
});
