port module AnalysisWorker exposing (main)

{-| A headless program that analyses pieces for sight-reading outside the app, so that the built-in pieces can ship already analysed.

It receives `{ pieceId, steps, measures }`, as the analysis bridge extracts them, and answers each with `{ answer }`, the piece's index as `SightReading.PieceIndex` encodes it, or `{ error }`.

-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Measure as Measure
import Score.Step as Step
import SightReading.Analysis as Analysis exposing (Analysis)
import SightReading.Pattern as Pattern
import SightReading.PieceIndex as PieceIndex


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
        Ok analysis ->
            Encode.object [ ( "answer", PieceIndex.encode (PieceIndex.ofAnalysis analysis) ) ]

        Err error ->
            Encode.object [ ( "error", Encode.string (Decode.errorToString error) ) ]


requestDecoder : Decoder Analysis
requestDecoder =
    Decode.map3 (Analysis.analyse Pattern.present)
        (Decode.field "pieceId" Decode.string)
        (Decode.field "measures" Measure.listDecoder)
        (Decode.field "steps" Step.listDecoder)
