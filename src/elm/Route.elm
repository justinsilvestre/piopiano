module Route exposing (Route(..), fromUrl, toPath)

{-| The screens of the app and the URL paths that reach them.
-}

import Scales.Request as ScalesRequest
import Url exposing (Url)
import Url.Parser as Parser exposing ((</>), Parser)


{-| `ScalesExerciseRoute` plays scales and arpeggios from memory; `ScaleItemRoute` opens one, named by its id, with its score.
-}
type Route
    = LibraryRoute
    | CollectionRoute String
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


fromUrl : Url -> Route
fromUrl url =
    Parser.parse parser url |> Maybe.withDefault NotFoundRoute


{-| The absolute path that leads to a route.
-}
toPath : Route -> String
toPath route =
    case route of
        LibraryRoute ->
            "/"

        CollectionRoute id ->
            "/collection/" ++ id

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

        ScaleItemRoute itemId ->
            "/scales/item/" ++ Url.percentEncode itemId

        ScalesSamplesRoute ->
            "/dev/scales"

        NotFoundRoute ->
            "/not-found"


parser : Parser (Route -> a) a
parser =
    Parser.oneOf
        [ Parser.map LibraryRoute Parser.top
        , Parser.map CollectionRoute (Parser.s "collection" </> Parser.string)
        , Parser.map PieceRoute (Parser.s "piece" </> Parser.string)
        , Parser.map SettingsRoute (Parser.s "settings")
        , Parser.map SightReadingRoute (Parser.s "sight-reading")
        , Parser.map ExerciseRoute (Parser.s "sight-reading" </> Parser.s "exercise")
        , Parser.map ExerciseSamplesRoute (Parser.s "dev" </> Parser.s "exercises")
        , Parser.map ScalesRoute (Parser.s "scales")
        , Parser.map (ScalesExerciseRoute ScalesRequest.DailySet) (Parser.s "scales" </> Parser.s "daily")
        , Parser.map (ScalesExerciseRoute ScalesRequest.LevelCheck) (Parser.s "scales" </> Parser.s "check")
        , Parser.map (ScalesRequest.PlayItem >> ScalesExerciseRoute) (Parser.s "scales" </> Parser.s "play" </> decodedSegment)
        , Parser.map ScaleItemRoute (Parser.s "scales" </> Parser.s "item" </> decodedSegment)
        , Parser.map ScalesSamplesRoute (Parser.s "dev" </> Parser.s "scales")
        ]


decodedSegment : Parser (String -> a) a
decodedSegment =
    Parser.custom "DECODED" Url.percentDecode
