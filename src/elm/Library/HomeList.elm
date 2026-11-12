module Library.HomeList exposing (HomeList(..), all, arrange, decoder, encode, label)

{-| The lists of the user's pieces that Home can show under its switchable heading.
-}

import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.Piece exposing (Piece)
import Progress.Attempt exposing (Mode(..))
import Progress.PieceProgress exposing (PieceProgress)
import Time


type HomeList
    = RecentlyPracticed
    | RecentlyOpened
    | BestScores


all : List HomeList
all =
    [ RecentlyPracticed, RecentlyOpened, BestScores ]


label : HomeList -> String
label homeList =
    case homeList of
        RecentlyPracticed ->
            "Recently practiced"

        RecentlyOpened ->
            "Recently opened"

        BestScores ->
            "Best scores"


{-| Picks and orders the pieces of a list, with the progress of each practiced piece by piece id.
When the chosen list is empty it falls back to recently opened pieces; `list` says which list was used.
-}
arrange : Dict String PieceProgress -> HomeList -> List Piece -> { list : HomeList, pieces : List Piece }
arrange progress homeList pieces =
    case ( homeList, piecesOf progress homeList pieces ) of
        ( RecentlyOpened, chosen ) ->
            { list = RecentlyOpened, pieces = chosen }

        ( _, [] ) ->
            { list = RecentlyOpened, pieces = piecesOf progress RecentlyOpened pieces }

        ( _, chosen ) ->
            { list = homeList, pieces = chosen }


piecesOf : Dict String PieceProgress -> HomeList -> List Piece -> List Piece
piecesOf progress homeList pieces =
    case homeList of
        RecentlyPracticed ->
            pieces
                |> List.filterMap (\piece -> Dict.get piece.id progress |> Maybe.map (\pieceProgress -> ( ( latestFirst pieceProgress.lastPracticedAt, titleKey piece ), piece )))
                |> sortByKey

        RecentlyOpened ->
            pieces
                |> List.filter (\piece -> Time.posixToMillis piece.lastOpenedAt > 0)
                |> List.map (\piece -> ( ( latestFirst piece.lastOpenedAt, titleKey piece ), piece ))
                |> sortByKey

        BestScores ->
            pieces
                |> List.filterMap (\piece -> Dict.get piece.id progress |> Maybe.andThen .best |> Maybe.map (\best -> ( bestKey best piece, piece )))
                |> sortByKey


{-| Orders by higher percent, then perfect, then Perform, then most recently reached, then title.
-}
bestKey : Progress.PieceProgress.Best -> Piece -> ( ( Float, Int, Int ), ( Int, String ) )
bestKey best piece =
    ( ( negate best.score.percent, firstWhen best.score.perfect, firstWhen (best.mode == PerformMode) )
    , ( latestFirst best.reachedAt, titleKey piece )
    )


firstWhen : Bool -> Int
firstWhen condition =
    if condition then
        0

    else
        1


latestFirst : Time.Posix -> Int
latestFirst time =
    negate (Time.posixToMillis time)


titleKey : Piece -> String
titleKey piece =
    String.toLower piece.title


sortByKey : List ( comparable, Piece ) -> List Piece
sortByKey keyed =
    keyed |> List.sortBy Tuple.first |> List.map Tuple.second


encode : HomeList -> Encode.Value
encode homeList =
    Encode.string
        (case homeList of
            RecentlyPracticed ->
                "practiced"

            RecentlyOpened ->
                "opened"

            BestScores ->
                "best"
        )


decoder : Decoder HomeList
decoder =
    Decode.string
        |> Decode.andThen
            (\name ->
                case name of
                    "practiced" ->
                        Decode.succeed RecentlyPracticed

                    "opened" ->
                        Decode.succeed RecentlyOpened

                    "best" ->
                        Decode.succeed BestScores

                    _ ->
                        Decode.fail ("Unknown home list: " ++ name)
            )
