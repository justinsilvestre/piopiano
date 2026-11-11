module SightReading.HandMeasurement exposing (decoder, encode)

{-| The stored form of the measurements of one hand's part of a candidate excerpt, which `SightReading.Measured` works out.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import SightReading.Level exposing (HandFit)


encode : HandFit -> Encode.Value
encode hand =
    Encode.object
        [ ( "span", Encode.int hand.span )
        , ( "longestLeap", Encode.int hand.longestLeap )
        , ( "notesPerMeasure", Encode.float hand.notesPerMeasure )
        , ( "legerLines", Encode.int hand.legerLines )
        , ( "isInUsualClef", Encode.bool hand.isInUsualClef )
        , ( "distinctPitches", Encode.int hand.distinctPitches )
        , ( "repeatedMeasures", Encode.int hand.repeatedMeasures )
        , ( "busiestHalfNote", Encode.int hand.busiestHalfNote )
        , ( "shortestValue", Encode.float hand.shortestValue )
        , ( "offBeatAlone", Encode.float hand.offBeatAlone )
        , ( "movesWhileHolding", Encode.int hand.movesWhileHolding )
        , ( "restShare", Encode.float hand.restShare )
        , ( "silentDownbeats", Encode.int hand.silentDownbeats )
        , ( "endsOnChromatic", Encode.bool hand.endsOnChromatic )
        , ( "endsOnLeadingNote", Encode.bool hand.endsOnLeadingNote )
        , ( "stepwiseShare", Encode.float hand.stepwiseShare )
        , ( "commonestFigure", Encode.int hand.commonestFigure )
        , ( "leadingRest", Encode.float hand.leadingRest )
        , ( "startsOnTail", Encode.bool hand.startsOnTail )
        , ( "endsOnPickup", Encode.bool hand.endsOnPickup )
        , ( "endsMidRun", Encode.bool hand.endsMidRun )
        , ( "measurePrints", Encode.list Encode.int hand.measurePrints )
        ]


decoder : Decoder HandFit
decoder =
    Decode.map8 HandFit
        (Decode.field "span" Decode.int)
        (Decode.field "longestLeap" Decode.int)
        (Decode.field "notesPerMeasure" Decode.float)
        (Decode.field "legerLines" Decode.int)
        (Decode.field "isInUsualClef" Decode.bool)
        (Decode.field "distinctPitches" Decode.int)
        (Decode.field "repeatedMeasures" Decode.int)
        (Decode.field "busiestHalfNote" Decode.int)
        |> andMap (Decode.field "shortestValue" Decode.float)
        |> andMap (Decode.field "offBeatAlone" Decode.float)
        |> andMap (Decode.field "movesWhileHolding" Decode.int)
        |> andMap (Decode.field "restShare" Decode.float)
        |> andMap (Decode.field "silentDownbeats" Decode.int)
        |> andMap (Decode.field "endsOnChromatic" Decode.bool)
        |> andMap (Decode.field "endsOnLeadingNote" Decode.bool)
        |> andMap (Decode.field "stepwiseShare" Decode.float)
        |> andMap (Decode.field "commonestFigure" Decode.int)
        |> andMap (Decode.field "leadingRest" Decode.float)
        |> andMap (Decode.field "startsOnTail" Decode.bool)
        |> andMap (Decode.field "endsOnPickup" Decode.bool)
        |> andMap (Decode.field "endsMidRun" Decode.bool)
        |> andMap (Decode.field "measurePrints" (Decode.list Decode.int))


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap =
    Decode.map2 (|>)
