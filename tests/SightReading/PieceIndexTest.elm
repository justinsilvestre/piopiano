module SightReading.PieceIndexTest exposing (suite)

import Expect
import Fixtures
import Json.Decode as Decode
import Json.Encode as Encode
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis as Analysis exposing (Analysis, Candidate)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Level exposing (HandFit)
import SightReading.PatternSet as PatternSet
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import Test exposing (Test, describe, test)


{-| Four measures of 4/4 in the major key of the given signature, in the right hand within a fifth.
Candidates in different keys have different music.
-}
candidate : Int -> Int -> List String -> Candidate
candidate fifths notesPerHand patternIds =
    { segment = { firstMeasure = 4, lastMeasure = 7, hasPickup = False, rightRange = Just ( 66, 73 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, asWritten = { longestLeap = 2, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] }
    , patternIds = patternIds
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = fifths
    , key = Just (Key.fromSignature Major fifths)
    , maxNotesRight = notesPerHand
    , maxNotesLeft = 0
    , tempoBpm = 90
    , handPatternIds = Nothing
    , rightHand = Just { handFit | measurePrints = [ fifths, 1, 2, 3 ] }
    , leftHand = Nothing
    , busiestHalfNote = 2
    , fingerprint = fifths
    , variants = Analysis.noVariants
    }


handFit : HandFit
handFit =
    Fixtures.handFit


basics : List String
basics =
    [ "key-no-sharps-or-flats", "time-4-4", "quarter-notes" ]


{-| A candidate that both hands play together, each within a fifth, the right hand a tune and the left an accompanying figure, with the given patterns in each hand's part alone.
-}
bothHands : List String -> List String -> Candidate
bothHands right left =
    let
        rightOnly =
            candidate 0 1 (basics ++ [ "hands-together", "staccato" ])

        segment =
            rightOnly.segment
    in
    { rightOnly | segment = { segment | leftRange = Just ( 48, 55 ) }, maxNotesLeft = 1, handPatternIds = Just { right = right, left = left }, leftHand = Just { handFit | stepwiseShare = 0, measurePrints = [ 100, 101, 102, 103 ] } }


{-| The candidate with the right hand's music changed in one more measure from the end, as when the piece plays the same tune again with another cadence.
-}
withOtherCadence : Candidate -> Candidate
withOtherCadence given =
    let
        changed prints =
            List.reverse (changeFirstSame (List.reverse prints))

        changeFirstSame prints =
            case prints of
                first :: rest ->
                    if first < 1000 then
                        (first + 1000) :: rest

                    else
                        first :: changeFirstSame rest

                [] ->
                    []
    in
    { given | fingerprint = given.fingerprint + 1, rightHand = Maybe.map (\hand -> { hand | measurePrints = changed hand.measurePrints }) given.rightHand }


{-| The candidate with the left hand's music changed, as when the piece plays the same tune again over another accompaniment.
-}
withOtherAccompaniment : Candidate -> Candidate
withOtherAccompaniment given =
    { given | fingerprint = given.fingerprint + 1, leftHand = Maybe.map (\hand -> { hand | measurePrints = List.map ((+) 10) hand.measurePrints }) given.leftHand }


withWholePatterns : List String -> Candidate -> Candidate
withWholePatterns patternIds given =
    { given | patternIds = patternIds }


crossing : Candidate -> Candidate
crossing given =
    let
        segment =
            given.segment
    in
    { given | segment = { segment | crossesSection = True } }


laterBy : Int -> Candidate -> Candidate
laterBy measures given =
    let
        segment =
            given.segment
    in
    { given | segment = { segment | firstMeasure = segment.firstMeasure + measures, lastMeasure = segment.lastMeasure + measures } }


analysisOf : List Candidate -> Analysis
analysisOf candidates =
    { pieceId = "piece", analyserVersion = Analysis.version, candidates = candidates }


indexed : PieceIndex
indexed =
    PieceIndex.ofAnalysis (analysisOf [ candidate 0 1 basics, candidate 2 1 [ "key-two-sharps", "time-4-4", "quarter-notes" ] ])


fitsAt : Int -> PieceIndex -> List PieceIndex.Fit
fitsAt level pieceIndex =
    pieceIndex.excerpts |> List.concatMap .fits |> List.filter (\fit -> fit.level == level)


firstFitAt : Int -> PieceIndex -> Maybe PieceIndex.Fit
firstFitAt level pieceIndex =
    pieceIndex.excerpts |> List.concatMap .fits |> List.filter (\fit -> fit.level == level) |> List.head


suite : Test
suite =
    describe "SightReading.PieceIndex"
        [ describe "ofAnalysis"
            [ test "keeps the piece's grade" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 2 1 [ "key-two-sharps", "time-4-4", "quarter-notes" ] ])
                        |> .grade
                        |> Maybe.map .grade
                        |> Expect.equal (Just 2)
            , test "leaves out a candidate that fits no level" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 0 9 basics ])
                        |> .excerpts
                        |> Expect.equal []
            , test "leaves out a candidate that carries on into another section" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ crossing (candidate 0 1 basics) ])
                        |> .excerpts
                        |> Expect.equal []
            , test "still grades the piece by a candidate that carries on into another section" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ crossing (candidate 2 1 [ "key-two-sharps", "time-4-4", "quarter-notes" ]) ])
                        |> .grade
                        |> Maybe.map .grade
                        |> Expect.equal (Just 2)
            , test "keeps only the first of candidates with the same music" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 0 1 basics, laterBy 8 (candidate 0 1 basics) ])
                        |> .excerpts
                        |> List.map .firstMeasure
                        |> Expect.equal [ 4 ]
            , test "offers a tune the piece plays again over another accompaniment once at a level" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ bothHands basics basics, laterBy 8 (withOtherAccompaniment (bothHands basics basics)) ])
                        |> .excerpts
                        |> List.filter (.fits >> List.any (.level >> (==) 1))
                        |> List.map .firstMeasure
                        |> Expect.equal [ 4 ]
            , test "offers a tune the piece plays again with another cadence once at a level" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ bothHands basics basics, laterBy 8 (withOtherCadence (bothHands basics basics)) ])
                        |> .excerpts
                        |> List.filter (.fits >> List.any (.level >> (==) 1))
                        |> List.map .firstMeasure
                        |> Expect.equal [ 4 ]
            , test "offers two tunes that differ in two measures" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ bothHands basics basics, laterBy 8 (withOtherCadence (withOtherCadence (bothHands basics basics))) ])
                        |> .excerpts
                        |> List.filter (.fits >> List.any (.level >> (==) 1))
                        |> List.map .firstMeasure
                        |> Expect.equal [ 4, 12 ]
            , test "keeps a candidate whose music an earlier candidate that carries on into another section has" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ crossing (candidate 0 1 basics), laterBy 8 (candidate 0 1 basics) ])
                        |> .excerpts
                        |> List.map .firstMeasure
                        |> Expect.equal [ 12 ]
            , test "keeps a candidate's measures" <|
                \_ ->
                    List.head indexed.excerpts
                        |> Maybe.map (\excerpt -> ( excerpt.firstMeasure, excerpt.lastMeasure ))
                        |> Expect.equal (Just ( 4, 7 ))
            , test "fits a candidate to Level 1 intact" <|
                \_ ->
                    firstFitAt 1 indexed
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [])
            , test "records the patterns of a candidate transposed to fit Level 1" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 2 1 [ "key-two-sharps", "time-4-4" ] ])
                        |> firstFitAt 1
                        |> Maybe.map (.patterns >> PatternSet.toIds)
                        |> Expect.equal (Just [ "key-no-sharps-or-flats", "time-4-4" ])
            , test "records only the kept hand's patterns of a candidate fitted to Level 1 with one hand" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ bothHands basics (basics ++ [ "staccato" ]) ])
                        |> firstFitAt 1
                        |> Maybe.map (.patterns >> PatternSet.toIds)
                        |> Expect.equal (Just [ "key-no-sharps-or-flats", "time-4-4", "quarter-notes" ])
            , test "does not keep an accompanying hand alone when the melody's part does not fit Level 1" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ bothHands (basics ++ [ "leaps-beyond-a-fifth" ]) basics ])
                        |> firstFitAt 1
                        |> Expect.equal Nothing
            , test "keeps one hand at Level 2 when the other hand's part does not fit" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ withWholePatterns (basics ++ [ "hands-together", "leaps-beyond-a-fifth" ]) (bothHands basics (basics ++ [ "leaps-beyond-a-fifth" ])) ])
                        |> firstFitAt 2
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [ OneHand RightHand ])
            , test "does not fit a candidate to Level 1 with one hand when its hands' patterns are not known" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ bothHands [] [] |> (\each -> { each | handPatternIds = Nothing }) ])
                        |> firstFitAt 1
                        |> Expect.equal Nothing
            , test "also fits a candidate to a level transposed into a key the level adds" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 0 1 basics ])
                        |> fitsAt 2
                        |> List.map .adaptations
                        |> List.member [ Transposed { semitones = 2, targetFifths = 2 } ]
                        |> Expect.equal True
            , test "keeps the candidate's first way of fitting a level first" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 0 1 basics ])
                        |> fitsAt 2
                        |> List.head
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [])
            , test "does not transpose a major candidate into a minor key the level adds" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 0 1 basics ])
                        |> fitsAt 2
                        |> List.length
                        |> Expect.equal 2
            , test "records the transposition that fits a candidate to Level 1" <|
                \_ ->
                    PieceIndex.ofAnalysis (analysisOf [ candidate 2 1 [ "key-two-sharps", "time-4-4" ] ])
                        |> firstFitAt 1
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [ Transposed { semitones = -2, targetFifths = 0 } ])
            ]
        , describe "encode and decoder"
            [ test "give back the same index" <|
                \_ ->
                    PieceIndex.encode indexed
                        |> Decode.decodeValue PieceIndex.decoder
                        |> Expect.equal (Ok indexed)
            , test "give back the Initial level and the last level among an excerpt's levels" <|
                \_ ->
                    let
                        atLevels =
                            { indexed | excerpts = [ { firstMeasure = 0, lastMeasure = 3, tempoBpm = 100, fits = List.map (\level -> { level = level, adaptations = [], patterns = PatternSet.fromIds basics }) [ 0, 1, 8 ] } ] }
                    in
                    PieceIndex.encode atLevels
                        |> Decode.decodeValue PieceIndex.decoder
                        |> Result.map (.excerpts >> List.concatMap .fits >> List.map .level)
                        |> Expect.equal (Ok [ 0, 1, 8 ])
            , test "give no excerpts to an index stored by an earlier version" <|
                \_ ->
                    Encode.object [ ( "pieceId", Encode.string "piece" ), ( "analyserVersion", Encode.int (PieceIndex.version - 1) ), ( "candidates", Encode.list identity [] ) ]
                        |> Decode.decodeValue PieceIndex.decoder
                        |> Result.map .excerpts
                        |> Expect.equal (Ok [])
            ]
        , describe "excerptDecoder"
            [ test "gives each level of a group of levels its own fit" <|
                \_ ->
                    Encode.list Encode.int [ 0, 3, 100, 10, 0, 1, 1 ]
                        |> Decode.decodeValue PieceIndex.excerptDecoder
                        |> Result.map (.fits >> List.map .level)
                        |> Expect.equal (Ok [ 1, 3 ])
            , test "reads the lowest bit as the Initial level" <|
                \_ ->
                    Encode.list Encode.int [ 0, 3, 100, 1, 0, 1, 1 ]
                        |> Decode.decodeValue PieceIndex.excerptDecoder
                        |> Result.map (.fits >> List.map .level)
                        |> Expect.equal (Ok [ 0 ])
            , test "reads as many pattern numbers for each group as the group gives" <|
                \_ ->
                    Encode.list Encode.int [ 0, 3, 100, 1, 0, 0, 2, 0, 1, 1 ]
                        |> Decode.decodeValue PieceIndex.excerptDecoder
                        |> Result.map (.fits >> List.map (.patterns >> PatternSet.toIds >> List.length))
                        |> Expect.equal (Ok [ 0, 1 ])
            , test "fails for an excerpt without its measures and tempo" <|
                \_ ->
                    Encode.list Encode.int [ 0, 3 ]
                        |> Decode.decodeValue PieceIndex.excerptDecoder
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        ]
