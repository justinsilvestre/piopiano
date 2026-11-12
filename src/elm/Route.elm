module Route exposing (LibraryQuery, ListView(..), Route(..), defaultQuery, fromUrl, toPath)

{-| The screens of the app and the URL paths that reach them.
-}

import Dict
import Library.Facets as Facets exposing (Source(..))
import Library.Genre as Genre
import Library.Period as Period
import Library.Sort as Sort exposing (Sort)
import Scales.Request as ScalesRequest
import SightReading.PieceGrade as PieceGrade
import Url exposing (Url)
import Url.Builder as Builder exposing (QueryParameter)
import Url.Parser as Parser exposing ((</>), (<?>), Parser)
import Url.Parser.Query as Query


{-| `ScalesExerciseRoute` plays scales and arpeggios from memory; `ScaleItemRoute` opens one, named by its id, with its score.
-}
type Route
    = HomeRoute
    | LibraryRoute LibraryQuery
    | CollectionRoute String LibraryQuery
    | PieceRoute String
    | SettingsRoute
    | SightReadingRoute
    | ExerciseRoute
    | ExerciseSamplesRoute
    | ScalesRoute
    | ScalesExerciseRoute ScalesRequest.Request
    | ScaleItemRoute String
    | ScalesSamplesRoute
    | NotFoundRoute


{-| What the library shows: the chosen chips and search, the sort, and whether the list shows collections or pieces.
A collection's page reads the same query but has no Pieces facet and no choice of view.
-}
type alias LibraryQuery =
    { selection : Facets.Selection
    , sort : Sort
    , view : ListView
    }


type ListView
    = CollectionsView
    | PiecesView


{-| Nothing chosen, in the order of the set, shown as collections.
-}
defaultQuery : LibraryQuery
defaultQuery =
    { selection = Facets.none, sort = Sort.SetOrder, view = CollectionsView }


fromUrl : Url -> Route
fromUrl url =
    Parser.parse parser url |> Maybe.withDefault NotFoundRoute


{-| The absolute path that leads to a route.
-}
toPath : Route -> String
toPath route =
    case route of
        HomeRoute ->
            "/"

        LibraryRoute query ->
            "/library" ++ Builder.toQuery (queryParameters query)

        CollectionRoute id query ->
            "/collection/" ++ id ++ Builder.toQuery (queryParameters query)

        PieceRoute id ->
            "/piece/" ++ id

        SettingsRoute ->
            "/settings"

        SightReadingRoute ->
            "/sight-reading"

        ExerciseRoute ->
            "/sight-reading/exercise"

        ExerciseSamplesRoute ->
            "/dev/exercises"

        ScalesRoute ->
            "/scales"

        ScalesExerciseRoute ScalesRequest.DailySet ->
            "/scales/daily"

        ScalesExerciseRoute ScalesRequest.LevelCheck ->
            "/scales/check"

        ScalesExerciseRoute (ScalesRequest.PlayItem itemId) ->
            "/scales/play/" ++ Url.percentEncode itemId

        ScalesExerciseRoute (ScalesRequest.Practice itemId) ->
            "/scales/practice/" ++ Url.percentEncode itemId

        ScaleItemRoute itemId ->
            "/scales/item/" ++ Url.percentEncode itemId

        ScalesSamplesRoute ->
            "/dev/scales"

        NotFoundRoute ->
            "/not-found"


parser : Parser (Route -> a) a
parser =
    Parser.oneOf
        [ Parser.map HomeRoute Parser.top
        , Parser.map LibraryRoute (Parser.s "library" <?> queryParser)
        , Parser.map CollectionRoute (Parser.s "collection" </> Parser.string <?> queryParser)
        , Parser.map PieceRoute (Parser.s "piece" </> Parser.string)
        , Parser.map SettingsRoute (Parser.s "settings")
        , Parser.map SightReadingRoute (Parser.s "sight-reading")
        , Parser.map ExerciseRoute (Parser.s "sight-reading" </> Parser.s "exercise")
        , Parser.map ExerciseSamplesRoute (Parser.s "dev" </> Parser.s "exercises")
        , Parser.map ScalesRoute (Parser.s "scales")
        , Parser.map (ScalesExerciseRoute ScalesRequest.DailySet) (Parser.s "scales" </> Parser.s "daily")
        , Parser.map (ScalesExerciseRoute ScalesRequest.LevelCheck) (Parser.s "scales" </> Parser.s "check")
        , Parser.map (ScalesRequest.PlayItem >> ScalesExerciseRoute) (Parser.s "scales" </> Parser.s "play" </> decodedSegment)
        , Parser.map (ScalesRequest.Practice >> ScalesExerciseRoute) (Parser.s "scales" </> Parser.s "practice" </> decodedSegment)
        , Parser.map ScaleItemRoute (Parser.s "scales" </> Parser.s "item" </> decodedSegment)
        , Parser.map ScalesSamplesRoute (Parser.s "dev" </> Parser.s "scales")
        ]


decodedSegment : Parser (String -> a) a
decodedSegment =
    Parser.custom "DECODED" Url.percentDecode


{-| The parameters of a query, in a fixed order, leaving out whatever is not chosen.
-}
queryParameters : LibraryQuery -> List QueryParameter
queryParameters { selection, sort, view } =
    List.filterMap identity
        [ selection.source |> Maybe.map (sourceSlug >> Builder.string "pieces")
        , selection.grade |> Maybe.map (gradeSlug >> Builder.string "grade")
        , selection.leaveOutHarderPassages |> whenTrue (Builder.string "harder" "leave-out")
        , selection.period |> Maybe.map (Period.label >> slug >> Builder.string "period")
        , selection.genre |> Maybe.map (Genre.label >> slug >> Builder.string "genre")
        , selection.composer |> Maybe.map (Builder.string "composer")
        , (sort /= Sort.SetOrder) |> whenTrue (Builder.string "sort" (sortSlug sort))
        , (view == PiecesView) |> whenTrue (Builder.string "view" "pieces")
        , (selection.search /= "") |> whenTrue (Builder.string "q" selection.search)
        ]


whenTrue : a -> Bool -> Maybe a
whenTrue value condition =
    if condition then
        Just value

    else
        Nothing


queryParser : Query.Parser LibraryQuery
queryParser =
    Query.map3 LibraryQuery
        selectionParser
        (oneOf "sort" sortSlug Sort.all |> Query.map (Maybe.withDefault Sort.SetOrder))
        (oneOf "view" (\_ -> "pieces") [ PiecesView ] |> Query.map (Maybe.withDefault CollectionsView))


selectionParser : Query.Parser Facets.Selection
selectionParser =
    Query.map7 Facets.Selection
        (oneOf "pieces" sourceSlug [ Yours, BuiltIn ])
        (oneOf "grade" gradeSlug (List.range 0 PieceGrade.beyond))
        (oneOf "period" (Period.label >> slug) Period.all)
        (oneOf "genre" (Genre.label >> slug) Genre.all)
        (Query.string "composer")
        (Query.string "q" |> Query.map (Maybe.withDefault ""))
        (oneOf "harder" (\_ -> "leave-out") [ True ] |> Query.map (Maybe.withDefault False))


{-| Reads a parameter whose value is the slug of one of the given choices.
-}
oneOf : String -> (a -> String) -> List a -> Query.Parser (Maybe a)
oneOf name toSlug choices =
    Query.enum name (Dict.fromList (List.map (\choice -> ( toSlug choice, choice )) choices))


sourceSlug : Source -> String
sourceSlug source =
    case source of
        Yours ->
            "yours"

        BuiltIn ->
            "built-in"


gradeSlug : Int -> String
gradeSlug grade =
    if grade <= 0 then
        "initial"

    else if grade >= PieceGrade.beyond then
        "beyond"

    else
        String.fromInt grade


sortSlug : Sort -> String
sortSlug sort =
    case sort of
        Sort.SetOrder ->
            "set"

        Sort.RecentlyPracticed ->
            "practiced"

        Sort.RecentlyOpened ->
            "opened"

        Sort.BestScores ->
            "best"

        Sort.Grade ->
            "grade"

        Sort.Title ->
            "title"

        Sort.Composer ->
            "composer"


{-| A label as it appears in a URL: "Film and game" becomes "film-and-game".
-}
slug : String -> String
slug label =
    String.toLower label |> String.words |> String.join "-"
