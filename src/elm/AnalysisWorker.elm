port module AnalysisWorker exposing (main)

{-| A headless program that analyses pieces for sight-reading outside the app, so that the built-in pieces can ship already analysed.

It answers each request with `{ answer }` or `{ error }`. The requests are tagged:

  - `{ tag: "versions" }` answers `{ analyser, index }`: the version of the candidates, and the version of a piece's index.
  - `{ tag: "analyse", pieceId, steps, measures }`, as the analysis bridge extracts them, answers the piece's analysis as `SightReading.Analysis` encodes it.
  - `{ tag: "index", analysis }` answers the index of an analysis as `SightReading.PieceIndex` encodes it.

-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Measure as Measure
import Score.Step as Step
import SightReading.Analysis as Analysis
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
        Ok answered ->
            Encode.object [ ( "answer", answered ) ]

        Err error ->
            Encode.object [ ( "error", Encode.string (Decode.errorToString error) ) ]


requestDecoder : Decoder Encode.Value
requestDecoder =
    Decode.field "tag" Decode.string
        |> Decode.andThen
            (\tag ->
                case tag of
                    "versions" ->
                        Decode.succeed (Encode.object [ ( "analyser", Encode.int Analysis.version ), ( "index", Encode.int PieceIndex.version ) ])

                    "analyse" ->
                        Decode.map3 (Analysis.analyse Pattern.present)
                            (Decode.field "pieceId" Decode.string)
                            (Decode.field "measures" Measure.listDecoder)
                            (Decode.field "steps" Step.listDecoder)
                            |> Decode.map Analysis.encode

                    "index" ->
                        Decode.field "analysis" Analysis.decoder
                            |> Decode.map (PieceIndex.ofAnalysis >> PieceIndex.encode)

                    _ ->
                        Decode.fail ("Unknown request: " ++ tag)
            )
