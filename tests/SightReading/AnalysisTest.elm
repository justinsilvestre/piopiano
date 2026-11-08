module SightReading.AnalysisTest exposing (suite)

import Expect
import Json.Decode as Decode
import MeasureFixtures exposing (Bar, chords, measuresOf, stepsOf)
import Score.Step exposing (Step)
import SightReading.Analysis as Analysis exposing (Analysis)
import SightReading.Segment as Segment exposing (Segment)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Analysis"
        [ analyseTests
        , currentTests
        , codecTests
        ]


analyseTests : Test
analyseTests =
    describe "analyse"
        [ test "attaches the ids the detector returns to every candidate" <|
            \_ ->
                analysed (\_ -> [ "fixed" ]) fourMeasures
                    |> .candidates
                    |> List.map .patternIds
                    |> Expect.equal [ [ "fixed" ] ]
        , test "gives the detector the steps of the candidate's measures" <|
            \_ ->
                analysed (\steps -> [ String.fromInt (List.length steps) ]) fourMeasures
                    |> .candidates
                    |> List.map .patternIds
                    |> Expect.equal [ [ "16" ] ]
        , test "records the piece id" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> .pieceId
                    |> Expect.equal "piece-1"
        , test "records the current analyser version" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> .analyserVersion
                    |> Expect.equal Analysis.version
        ]


currentTests : Test
currentTests =
    describe "isCurrent"
        [ test "is true for an analysis made by the current version" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> Analysis.isCurrent
                    |> Expect.equal True
        , test "is false for an analysis made by another version" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> (\analysis -> { analysis | analyserVersion = Analysis.version - 1 })
                    |> Analysis.isCurrent
                    |> Expect.equal False
        ]


codecTests : Test
codecTests =
    describe "codec"
        [ test "round-trips an analysis" <|
            \_ ->
                analysed (\_ -> [ "fixed" ]) fourMeasures
                    |> roundTrip Analysis.encode Analysis.decoder
                    |> Expect.equal (Ok (analysed (\_ -> [ "fixed" ]) fourMeasures))
        , test "round-trips a segment whose hands do not play" <|
            \_ ->
                { silentSegment | rightRange = Nothing, leftRange = Nothing }
                    |> roundTrip Segment.encode Segment.decoder
                    |> Expect.equal (Ok { silentSegment | rightRange = Nothing, leftRange = Nothing })
        , test "round-trips a segment with ranges" <|
            \_ ->
                { silentSegment | rightRange = Just ( 60, 72 ), leftRange = Just ( 40, 55 ) }
                    |> roundTrip Segment.encode Segment.decoder
                    |> Expect.equal (Ok { silentSegment | rightRange = Just ( 60, 72 ), leftRange = Just ( 40, 55 ) })
        ]


roundTrip : (a -> Decode.Value) -> Decode.Decoder a -> a -> Result Decode.Error a
roundTrip encode decoder value =
    Decode.decodeValue decoder (encode value)


silentSegment : Segment
silentSegment =
    { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Nothing, leftRange = Nothing, longestLeap = 0, notesPerMeasure = 0, closure = 0.5 }


analysed : (List Step -> List String) -> List Bar -> Analysis
analysed detector bars =
    Analysis.analyse detector "piece-1" (measuresOf bars) (stepsOf bars)


fourMeasures : List Bar
fourMeasures =
    List.repeat 4 running


running : Bar
running =
    chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 65 ], [ 48 ] ) ]
