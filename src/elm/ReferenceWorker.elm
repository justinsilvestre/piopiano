port module ReferenceWorker exposing (main)

{-| A headless program that works out what the app would show for a piece's key and suggested sections,
so that both can be measured against reference scores outside the app.

It receives `{ steps, measures }`, as the score extraction gives them, and answers each with `{ answer }` or `{ error }`.
The answer holds the name of the piece's key, or null when the app finds none, and the position of the first measure
of each suggested section.

-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Key as Key
import Score.KeyFinding as KeyFinding
import Score.Measure as Measure exposing (Measure)
import Score.Step as Step exposing (Step)
import Score.Suggestions as Suggestions


port analyse : (Decode.Value -> msg) -> Sub msg


port analysed : Encode.Value -> Cmd msg


main : Program () () Decode.Value
main =
    Platform.worker
        { init = \_ -> ( (), Cmd.none )
        , update = \request _ -> ( (), analysed (answer request) )
        , subscriptions = \_ -> analyse identity
        }


answer : Decode.Value -> Encode.Value
answer request =
    case Decode.decodeValue requestDecoder request of
        Ok ( measures, steps ) ->
            Encode.object [ ( "answer", findings measures steps ) ]

        Err error ->
            Encode.object [ ( "error", Encode.string (Decode.errorToString error) ) ]


findings : List Measure -> List Step -> Encode.Value
findings measures steps =
    Encode.object
        [ ( "key", KeyFinding.ofPiece steps |> Maybe.map (Key.name >> Encode.string) |> Maybe.withDefault Encode.null )
        , ( "sectionStarts", Encode.list Encode.int (List.map .first (Suggestions.suggest measures steps)) )
        ]


requestDecoder : Decoder ( List Measure, List Step )
requestDecoder =
    Decode.map2 Tuple.pair
        (Decode.field "measures" Measure.listDecoder)
        (Decode.field "steps" Step.listDecoder)
