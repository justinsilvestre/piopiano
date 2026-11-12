module SightReading.PieceGradeTest exposing (suite)

import Expect
import Fixtures
import Json.Decode as Decode
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis exposing (Analysis, Candidate, noVariants)
import SightReading.PieceGrade as PieceGrade exposing (PieceGrade)
import SightReading.PieceGradeTable exposing (Reason(..))
import Test exposing (Test, describe, test)


{-| A candidate over the given measures of 4/4 in C major, with single notes at a slow pace and the given patterns.
-}
candidate : Int -> Int -> List String -> Candidate
candidate firstMeasure lastMeasure patternIds =
    { segment = { firstMeasure = firstMeasure, lastMeasure = lastMeasure, hasPickup = False, rightRange = Just ( 60, 67 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, asWritten = { longestLeap = 2, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] }
    , patternIds = patternIds
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = 0
    , key = Nothing
    , maxNotesRight = 1
    , maxNotesLeft = 0
    , tempoBpm = 100
    , handPatternIds = Nothing
    , rightHand = Just Fixtures.handFit
    , leftHand = Nothing
    , busiestHalfNote = 2
    , fingerprint = 0
    , longestIrregularTuplet = 0
    , variants = noVariants
    }


{-| A piece of ten measures, each its own candidate, where the given measures have the given pattern.
-}
tenMeasures : List Int -> String -> Analysis
tenMeasures harder patternId =
    List.range 0 9
        |> List.map
            (\measure ->
                if List.member measure harder then
                    candidate measure measure [ "quarter-notes", patternId ]

                else
                    candidate measure measure [ "quarter-notes" ]
            )
        |> analysisOf


{-| A piece of ten measures, each its own candidate, whose excerpts strike a note tied in at their start with the given leap and notes per measure,
while the music as written holds it.
-}
tiedInEveryMeasure : Int -> Float -> Analysis
tiedInEveryMeasure leap notes =
    List.range 0 9
        |> List.map
            (\measure ->
                let
                    plain =
                        candidate measure measure [ "quarter-notes" ]

                    segment =
                        plain.segment
                in
                { plain | segment = { segment | longestLeap = leap, notesPerMeasure = notes } }
            )
        |> analysisOf


analysisOf : List Candidate -> Analysis
analysisOf candidates =
    { pieceId = "piece", analyserVersion = 0, candidates = candidates }


gradeOf : Analysis -> Maybe Int
gradeOf analysis =
    PieceGrade.ofAnalysis analysis |> Maybe.map .grade


passageOf : Analysis -> Maybe PieceGrade.HarderPassage
passageOf analysis =
    PieceGrade.ofAnalysis analysis |> Maybe.andThen .harderPassage


roundTrip : PieceGrade -> Result Decode.Error (Maybe PieceGrade)
roundTrip pieceGrade =
    Decode.decodeValue PieceGrade.decoder (PieceGrade.encode (Just pieceGrade))


suite : Test
suite =
    describe "SightReading.PieceGrade"
        [ describe "ofAnalysis"
            [ test "gives no grade to a piece without candidates" <|
                \_ ->
                    gradeOf (analysisOf [])
                        |> Expect.equal Nothing
            , test "gives Initial to a piece with only patterns of the Initial level" <|
                \_ ->
                    gradeOf (tenMeasures [] "quarter-notes")
                        |> Expect.equal (Just 0)
            , test "gives Grade 1 to a piece with a Grade 1 pattern in every measure" <|
                \_ ->
                    gradeOf (tenMeasures (List.range 0 9) "outside-five-finger-position")
                        |> Expect.equal (Just 1)
            , test "is not raised by harder measures making up a fifth of the piece" <|
                \_ ->
                    gradeOf (tenMeasures [ 3, 8 ] "triplets")
                        |> Expect.equal (Just 0)
            , test "is raised by harder measures making up more than a fifth of the piece" <|
                \_ ->
                    gradeOf (tenMeasures [ 2, 3, 8 ] "triplets")
                        |> Expect.equal (Just 3)
            , test "takes each measure's grade from the shortest candidates that contain it" <|
                \_ ->
                    gradeOf (analysisOf [ candidate 0 7 [ "triplets" ], candidate 0 3 [ "quarter-notes" ], candidate 4 7 [ "quarter-notes" ] ])
                        |> Expect.equal (Just 0)
            , test "takes the lowest grade among the shortest candidates that contain a measure" <|
                \_ ->
                    gradeOf (analysisOf [ candidate 0 3 [ "triplets" ], candidate 0 3 [ "quarter-notes" ] ])
                        |> Expect.equal (Just 0)
            , test "measures leaps as written, holding a note tied in at a candidate's start" <|
                \_ ->
                    gradeOf (tiedInEveryMeasure 34 4)
                        |> Expect.equal (Just 0)
            , test "measures speed as written, holding a note tied in at a candidate's start" <|
                \_ ->
                    gradeOf (tiedInEveryMeasure 2 64)
                        |> Expect.equal (Just 0)
            ]
        , describe "ofAnalysis, for a harder passage,"
            [ test "finds no passage only one grade above the piece's grade" <|
                \_ ->
                    passageOf (tenMeasures [ 6, 7 ] "outside-five-finger-position")
                        |> Expect.equal Nothing
            , test "gives the first and last measures of a passage two grades above" <|
                \_ ->
                    passageOf (tenMeasures [ 6, 7 ] "octave-sign")
                        |> Maybe.map (\passage -> ( passage.firstMeasure, passage.lastMeasure ))
                        |> Expect.equal (Just ( 6, 7 ))
            , test "gives the grade the passage reaches" <|
                \_ ->
                    passageOf (tenMeasures [ 6, 7 ] "octave-sign")
                        |> Maybe.map .grade
                        |> Expect.equal (Just 4)
            , test "gives the patterns that raise the passage above the piece's grade" <|
                \_ ->
                    passageOf (tenMeasures [ 6, 7 ] "octave-sign")
                        |> Maybe.map .reasons
                        |> Expect.equal (Just [ PatternReason "octave-sign" ])
            , test "names fast notes when speed raises the passage" <|
                \_ ->
                    List.range 0 9
                        |> List.map (\measure -> candidate measure measure [ "quarter-notes" ])
                        |> List.map
                            (\each ->
                                if each.segment.firstMeasure >= 8 then
                                    { each | segment = { firstMeasure = each.segment.firstMeasure, lastMeasure = each.segment.lastMeasure, hasPickup = False, rightRange = Just ( 60, 67 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 32, asWritten = { longestLeap = 2, notesPerMeasure = 32 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] } }

                                else
                                    each
                            )
                        |> analysisOf
                        |> passageOf
                        |> Maybe.map .reasons
                        |> Expect.equal (Just [ FastNotes ])
            , test "names wide leaps when leaps raise the passage" <|
                \_ ->
                    List.range 0 9
                        |> List.map (\measure -> candidate measure measure [ "quarter-notes" ])
                        |> List.map
                            (\each ->
                                if each.segment.firstMeasure >= 8 then
                                    { each | segment = { firstMeasure = each.segment.firstMeasure, lastMeasure = each.segment.lastMeasure, hasPickup = False, rightRange = Just ( 36, 67 ), leftRange = Nothing, longestLeap = 24, notesPerMeasure = 4, asWritten = { longestLeap = 24, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] } }

                                else
                                    each
                            )
                        |> analysisOf
                        |> passageOf
                        |> Maybe.map .reasons
                        |> Expect.equal (Just [ WideLeaps ])
            , test "names irregular tuplets when they raise the passage" <|
                \_ ->
                    List.range 0 9
                        |> List.map (\measure -> candidate measure measure [ "quarter-notes" ])
                        |> List.map
                            (\each ->
                                if each.segment.firstMeasure >= 8 then
                                    { each | longestIrregularTuplet = 11 }

                                else
                                    each
                            )
                        |> analysisOf
                        |> passageOf
                        |> Maybe.map .reasons
                        |> Expect.equal (Just [ IrregularTuplets ])
            , test "names the key after the patterns when the key raises the passage" <|
                \_ ->
                    List.range 0 9
                        |> List.map (\measure -> candidate measure measure [ "quarter-notes" ])
                        |> List.map
                            (\each ->
                                if each.segment.firstMeasure >= 8 then
                                    { each | fifths = -3, patternIds = [ "quarter-notes", "sixteenth-notes" ] }

                                else
                                    each
                            )
                        |> analysisOf
                        |> passageOf
                        |> Maybe.map .reasons
                        |> Expect.equal (Just [ PatternReason "sixteenth-notes", InKey ( -3, Major ) ])
            , test "keeps measures apart as separate passages" <|
                \_ ->
                    passageOf (tenMeasures [ 2, 6 ] "octave-sign")
                        |> Maybe.map (\passage -> ( passage.firstMeasure, passage.lastMeasure ))
                        |> Expect.equal (Just ( 2, 2 ))
            , test "chooses the passage that reaches the highest grade" <|
                \_ ->
                    analysisOf (List.map (\measure -> candidate measure measure [ "quarter-notes" ]) [ 0, 1, 2, 3, 4, 5, 7, 9 ] ++ [ candidate 6 6 [ "spread-chords" ], candidate 8 8 [ "octave-sign" ] ])
                        |> passageOf
                        |> Maybe.map .firstMeasure
                        |> Expect.equal (Just 8)
            ]
        , describe "label"
            [ test "names a grade" <|
                \_ ->
                    PieceGrade.label 3
                        |> Expect.equal "Grade 3"
            , test "names the grade below the first" <|
                \_ ->
                    PieceGrade.label 0
                        |> Expect.equal "Initial"
            , test "names the grade beyond the eighth" <|
                \_ ->
                    PieceGrade.label PieceGrade.beyond
                        |> Expect.equal "Beyond Grade 8"
            ]
        , describe "encode and decoder"
            [ test "give back a grade without a harder passage" <|
                \_ ->
                    roundTrip { grade = 3, harderPassage = Nothing }
                        |> Expect.equal (Ok (Just { grade = 3, harderPassage = Nothing }))
            , test "give back the Initial grade" <|
                \_ ->
                    roundTrip { grade = 0, harderPassage = Nothing }
                        |> Expect.equal (Ok (Just { grade = 0, harderPassage = Nothing }))
            , test "give back a passage raised by its key" <|
                \_ ->
                    let
                        pieceGrade =
                            { grade = 0, harderPassage = Just { grade = 3, firstMeasure = 8, lastMeasure = 9, reasons = [ InKey ( -3, Minor ), InKey ( 4, Major ) ] } }
                    in
                    roundTrip pieceGrade
                        |> Expect.equal (Ok (Just pieceGrade))
            , test "give back a grade with a harder passage" <|
                \_ ->
                    let
                        pieceGrade =
                            { grade = 3, harderPassage = Just { grade = 5, firstMeasure = 16, lastMeasure = 23, reasons = [ PatternReason "sixteenth-notes", PatternReason "triplets", FastNotes ] } }
                    in
                    roundTrip pieceGrade
                        |> Expect.equal (Ok (Just pieceGrade))
            ]
        ]
