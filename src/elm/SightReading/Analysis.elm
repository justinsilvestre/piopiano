module SightReading.Analysis exposing (Analysis, Candidate, analyse, decoder, encode, isCurrent, version)

{-| What is known about a piece for sight-reading: its candidate excerpts and the patterns each contains.
It is computed in the background and kept as a cache, so it can always be recomputed.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Measure exposing (Measure)
import Score.Step exposing (Step)
import SightReading.Segment as Segment exposing (Segment)


type alias Analysis =
    { pieceId : String
    , analyserVersion : Int
    , candidates : List Candidate
    }


type alias Candidate =
    { segment : Segment
    , patternIds : List String
    }


{-| Increase this whenever segmentation or pattern detection changes, so that stored analyses are redone.
-}
version : Int
version =
    1


{-| Every excerpt length, in measures, that any level allows.
-}
lengths : List Int
lengths =
    [ 4, 6, 8, 12, 16, 20, 24, 32 ]


isCurrent : Analysis -> Bool
isCurrent analysis =
    analysis.analyserVersion == version


{-| Analyses a piece, given a function that lists the ids of the patterns present in some steps.
-}
analyse : (List Step -> List String) -> String -> List Measure -> List Step -> Analysis
analyse detectPatterns pieceId measures steps =
    { pieceId = pieceId
    , analyserVersion = version
    , candidates =
        Segment.candidates lengths measures steps
            |> List.map (\segment -> { segment = segment, patternIds = detectPatterns (Segment.stepsIn segment steps) })
    }


encode : Analysis -> Encode.Value
encode analysis =
    Encode.object
        [ ( "pieceId", Encode.string analysis.pieceId )
        , ( "analyserVersion", Encode.int analysis.analyserVersion )
        , ( "candidates", Encode.list encodeCandidate analysis.candidates )
        ]


encodeCandidate : Candidate -> Encode.Value
encodeCandidate candidate =
    Encode.object
        [ ( "segment", Segment.encode candidate.segment )
        , ( "patternIds", Encode.list Encode.string candidate.patternIds )
        ]


decoder : Decoder Analysis
decoder =
    Decode.map3 Analysis
        (Decode.field "pieceId" Decode.string)
        (Decode.field "analyserVersion" Decode.int)
        (Decode.field "candidates" (Decode.list candidateDecoder))


candidateDecoder : Decoder Candidate
candidateDecoder =
    Decode.map2 Candidate
        (Decode.field "segment" Segment.decoder)
        (Decode.field "patternIds" (Decode.list Decode.string))
