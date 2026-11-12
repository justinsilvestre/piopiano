module RouteTest exposing (suite)

import Expect
import Library.Facets as Facets exposing (Source(..))
import Library.Genre exposing (Genre(..))
import Library.Period exposing (Period(..))
import Library.Sort exposing (Sort(..))
import Route exposing (ListView(..), Route(..))
import Scales.Request exposing (Request(..))
import Test exposing (Test, describe, test)
import Url


routeOf : String -> Maybe Route
routeOf path =
    Url.fromString ("https://piopiano.test" ++ path) |> Maybe.map Route.fromUrl


roundTrip : Route -> Maybe Route
roundTrip route =
    routeOf (Route.toPath route)


defaultQuery : Route.LibraryQuery
defaultQuery =
    Route.defaultQuery


libraryGrade : Route -> Maybe Int
libraryGrade route =
    case route of
        LibraryRoute query ->
            query.selection.grade

        _ ->
            Nothing


withGrade : Int -> Route.LibraryQuery -> Route.LibraryQuery
withGrade grade query =
    let
        selection =
            query.selection
    in
    { query | selection = { selection | grade = Just grade } }


withGradeRoute : Int -> Route -> Route
withGradeRoute grade route =
    case route of
        LibraryRoute query ->
            LibraryRoute (withGrade grade query)

        _ ->
            route


withSource : Source -> Route.LibraryQuery
withSource source =
    let
        selection =
            Facets.none
    in
    { defaultQuery | selection = { selection | source = Just source } }


everything : Route.LibraryQuery
everything =
    { selection =
        { source = Just Yours
        , grade = Just 3
        , period = Just ClassicalPeriod
        , genre = Just FilmAndGame
        , composer = Just "Bach, J.S. & Sons/Co?"
        , search = "minuet in g#"
        , leaveOutHarderPassages = True
        }
    , sort = BestScores
    , view = PiecesView
    }


suite : Test
suite =
    describe "Route"
        [ describe "when reading a library path"
            [ test "reads the root as Home" <|
                \_ -> routeOf "/" |> Expect.equal (Just HomeRoute)
            , test "reads the library with nothing chosen" <|
                \_ -> routeOf "/library" |> Expect.equal (Just (LibraryRoute Route.defaultQuery))
            , test "reads a chosen grade" <|
                \_ -> routeOf "/library?grade=4" |> Maybe.map libraryGrade |> Expect.equal (Just (Just 4))
            , test "reads the Initial grade" <|
                \_ -> routeOf "/library?grade=initial" |> Maybe.map libraryGrade |> Expect.equal (Just (Just 0))
            , test "ignores a grade it does not know" <|
                \_ -> routeOf "/library?grade=12" |> Maybe.map libraryGrade |> Expect.equal (Just Nothing)
            , test "reads a collection with chips" <|
                \_ -> routeOf "/collection/burgmuller?grade=2" |> Expect.equal (Just (CollectionRoute "burgmuller" (withGrade 2 Route.defaultQuery)))
            , test "reads a collection with nothing chosen" <|
                \_ -> routeOf "/collection/burgmuller" |> Expect.equal (Just (CollectionRoute "burgmuller" Route.defaultQuery))
            ]
        , describe "when building a library path"
            [ test "leaves out everything not chosen" <|
                \_ -> Route.toPath (LibraryRoute Route.defaultQuery) |> Expect.equal "/library"
            , test "names a chosen grade and sort" <|
                \_ -> Route.toPath (LibraryRoute { defaultQuery | sort = Title } |> withGradeRoute 0) |> Expect.equal "/library?grade=initial&sort=title"
            , test "leads back to Home" <|
                \_ -> roundTrip HomeRoute |> Expect.equal (Just HomeRoute)
            , test "leads back to the library with every chip, the sort, the view, and the search" <|
                \_ -> roundTrip (LibraryRoute everything) |> Expect.equal (Just (LibraryRoute everything))
            , test "leads back to a collection with its chips" <|
                \_ -> roundTrip (CollectionRoute "c" everything) |> Expect.equal (Just (CollectionRoute "c" everything))
            , test "leads back to the library with the Built in chip" <|
                \_ -> roundTrip (LibraryRoute (withSource BuiltIn)) |> Expect.equal (Just (LibraryRoute (withSource BuiltIn)))
            , test "leads back to the library with a grade beyond Grade 8" <|
                \_ -> roundTrip (LibraryRoute (withGrade 9 Route.defaultQuery)) |> Expect.equal (Just (LibraryRoute (withGrade 9 Route.defaultQuery)))
            ]
        , describe "when building a collection path"
            [ test "leads back to a collection" <|
                \_ -> roundTrip (CollectionRoute "abc" Route.defaultQuery) |> Expect.equal (Just (CollectionRoute "abc" Route.defaultQuery))
            ]
        , describe "when reading a scales path"
            [ test "reads the scales home" <|
                \_ -> routeOf "/scales" |> Expect.equal (Just ScalesRoute)
            , test "reads today's scales set" <|
                \_ -> routeOf "/scales/daily" |> Expect.equal (Just (ScalesExerciseRoute DailySet))
            , test "reads the scales level check" <|
                \_ -> routeOf "/scales/check" |> Expect.equal (Just (ScalesExerciseRoute LevelCheck))
            , test "reads an item to play from memory" <|
                \_ -> routeOf "/scales/play/scale.c-major.right.1-octave" |> Expect.equal (Just (ScalesExerciseRoute (PlayItem "scale.c-major.right.1-octave")))
            , test "reads an item to practice from memory" <|
                \_ -> routeOf "/scales/practice/scale.c-major.right.1-octave" |> Expect.equal (Just (ScalesExerciseRoute (Practice "scale.c-major.right.1-octave")))
            , test "reads an item to open with its score" <|
                \_ -> routeOf "/scales/item/scale.c-major.right.1-octave" |> Expect.equal (Just (ScaleItemRoute "scale.c-major.right.1-octave"))
            , test "reads the scales samples" <|
                \_ -> routeOf "/dev/scales" |> Expect.equal (Just ScalesSamplesRoute)
            ]
        , describe "when building a path"
            [ test "leads back to the scales home" <|
                \_ -> roundTrip ScalesRoute |> Expect.equal (Just ScalesRoute)
            , test "leads back to today's scales set" <|
                \_ -> roundTrip (ScalesExerciseRoute DailySet) |> Expect.equal (Just (ScalesExerciseRoute DailySet))
            , test "leads back to the scales level check" <|
                \_ -> roundTrip (ScalesExerciseRoute LevelCheck) |> Expect.equal (Just (ScalesExerciseRoute LevelCheck))
            , test "leads back to an item to play, whatever characters its id holds" <|
                \_ -> roundTrip (ScalesExerciseRoute (PlayItem "scale.f#/b minor")) |> Expect.equal (Just (ScalesExerciseRoute (PlayItem "scale.f#/b minor")))
            , test "leads back to an item to practice, whatever characters its id holds" <|
                \_ -> roundTrip (ScalesExerciseRoute (Practice "scale.f#/b minor")) |> Expect.equal (Just (ScalesExerciseRoute (Practice "scale.f#/b minor")))
            , test "leads back to an item to open, whatever characters its id holds" <|
                \_ -> roundTrip (ScaleItemRoute "scale.f#/b minor") |> Expect.equal (Just (ScaleItemRoute "scale.f#/b minor"))
            , test "leads back to the scales samples" <|
                \_ -> roundTrip ScalesSamplesRoute |> Expect.equal (Just ScalesSamplesRoute)
            , test "leads back to a piece" <|
                \_ -> roundTrip (PieceRoute "abc") |> Expect.equal (Just (PieceRoute "abc"))
            , test "leads back to the sight-reading exercise" <|
                \_ -> roundTrip ExerciseRoute |> Expect.equal (Just ExerciseRoute)
            ]
        ]
