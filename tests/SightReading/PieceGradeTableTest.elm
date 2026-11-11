module SightReading.PieceGradeTableTest exposing (suite)

import Expect
import Fixtures
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis exposing (Candidate, noVariants)
import SightReading.Pattern as Pattern
import SightReading.PieceGradeTable as Table
import Test exposing (Test, describe, test)


{-| Four measures of 4/4 in C major, with single notes at a slow pace and the given patterns.
-}
plain : List String -> Candidate
plain patternIds =
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 60, 67 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, asWritten = { longestLeap = 2, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] }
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


quarterNotes : Candidate
quarterNotes =
    plain [ "quarter-notes" ]


withNotesPerMeasure : Float -> Candidate -> Candidate
withNotesPerMeasure notes candidate =
    let
        segment =
            candidate.segment
    in
    { candidate | segment = { segment | notesPerMeasure = notes } }


suite : Test
suite =
    describe "SightReading.PieceGradeTable"
        [ describe "entries"
            [ test "give a grade to every pattern of the catalog but the key patterns" <|
                \_ ->
                    List.filter (\pattern -> Pattern.keyOfPattern pattern.id == Nothing && not (List.any (\entry -> entry.patternId == pattern.id) Table.entries)) Pattern.catalog
                        |> List.map .id
                        |> Expect.equal []
            , test "give a reason wherever a pattern's grade differs from its sight-reading level" <|
                \_ ->
                    Table.entries
                        |> List.filter (\entry -> String.isEmpty entry.reason && Maybe.map .level (Pattern.byId entry.patternId) /= Just entry.grade)
                        |> List.map .patternId
                        |> Expect.equal []
            , test "keep the sight-reading level wherever the source is the sight-reading parameters" <|
                \_ ->
                    Table.entries
                        |> List.filter (\entry -> entry.source == Table.SightReadingParameters && Maybe.map .level (Pattern.byId entry.patternId) /= Just entry.grade)
                        |> List.map .patternId
                        |> Expect.equal []
            , test "give a reason wherever the source is the app's own judgment" <|
                \_ ->
                    Table.entries
                        |> List.filter (\entry -> entry.source == Table.OwnJudgment && String.isEmpty entry.reason)
                        |> List.map .patternId
                        |> Expect.equal []
            , test "count three-note chords for Grade 2" <|
                \_ ->
                    Table.ofPattern "three-part-chords"
                        |> Expect.equal 2
            , test "count the patterns of the Initial level for Initial" <|
                \_ ->
                    List.filter (\pattern -> Pattern.keyOfPattern pattern.id == Nothing) (Pattern.forLevel 0)
                        |> List.filter (\pattern -> Table.ofPattern pattern.id /= 0)
                        |> List.map .id
                        |> Expect.equal []
            , test "count hands together for Initial" <|
                \_ ->
                    Table.ofPattern "hands-together"
                        |> Expect.equal 0
            ]
        , describe "sourceOf"
            [ test "takes a key's grade from the scale requirements" <|
                \_ ->
                    Table.sourceOf (Table.InKey ( 2, Major ))
                        |> Expect.equal Table.ScaleRequirements
            , test "takes a pattern's source from its entry" <|
                \_ ->
                    Table.sourceOf (Table.PatternReason "quarter-notes")
                        |> Expect.equal Table.SightReadingParameters
            ]
        , describe "reasonFromId"
            [ test "reads the id of irregular tuplets back" <|
                \_ ->
                    Table.reasonFromId (Table.reasonId Table.IrregularTuplets)
                        |> Expect.equal Table.IrregularTuplets
            ]
        , describe "ofKey"
            [ test "counts C major for Initial" <|
                \_ ->
                    Table.ofKey 0 (Just Major)
                        |> Expect.equal ( ( 0, Major ), 0 )
            , test "counts A minor for Grade 1" <|
                \_ ->
                    Table.ofKey 0 (Just Minor)
                        |> Expect.equal ( ( 0, Minor ), 1 )
            , test "counts A major for Grade 2" <|
                \_ ->
                    Table.ofKey 3 (Just Major)
                        |> Expect.equal ( ( 3, Major ), 2 )
            , test "counts E major for Grade 3" <|
                \_ ->
                    Table.ofKey 4 (Just Major)
                        |> Expect.equal ( ( 4, Major ), 3 )
            , test "counts F-sharp major for Grade 4" <|
                \_ ->
                    Table.ofKey 6 (Just Major)
                        |> Expect.equal ( ( 6, Major ), 4 )
            , test "counts G-flat major as F-sharp major" <|
                \_ ->
                    Table.ofKey -6 (Just Major)
                        |> Expect.equal ( ( -6, Major ), 4 )
            , test "counts E-flat minor for Grade 5" <|
                \_ ->
                    Table.ofKey -6 (Just Minor)
                        |> Expect.equal ( ( -6, Minor ), 5 )
            , test "counts a key with seven sharps for Grade 5" <|
                \_ ->
                    Table.ofKey 7 (Just Minor)
                        |> Expect.equal ( ( 7, Minor ), 5 )
            , test "reads a signature whose mode is not known in the key of the lower grade" <|
                \_ ->
                    Table.ofKey 3 Nothing
                        |> Expect.equal ( ( 3, Major ), 2 )
            , test "reads one flat without a known mode as D minor" <|
                \_ ->
                    Table.ofKey -1 Nothing
                        |> Expect.equal ( ( -1, Minor ), 0 )
            , test "reads a church mode as either key of its signature" <|
                \_ ->
                    Table.ofKey 1 (Just Dorian)
                        |> Expect.equal ( ( 1, Major ), 1 )
            ]
        , describe "ofCandidate"
            [ test "gives the highest grade of a candidate's patterns" <|
                \_ ->
                    Table.ofCandidate (plain [ "quarter-notes", "triplets" ])
                        |> Expect.equal 3
            , test "adds a grade when three demands reach the candidate's highest grade" <|
                \_ ->
                    Table.ofCandidate (plain [ "triplets", "spread-chords", "time-9-8" ])
                        |> Expect.equal 4
            , test "gives Initial to a candidate of the Initial level in C major" <|
                \_ ->
                    Table.ofCandidate quarterNotes
                        |> Expect.equal 0
            , test "counts the key of the candidate's mode" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | fifths = 2, key = Just (Key.fromSignature Minor 2) }
                        |> Expect.equal 3
            , test "counts a key with five flats for Grade 5" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | fifths = -5 }
                        |> Expect.equal 5
            , test "counts a key pattern for no grade of its own" <|
                \_ ->
                    Table.ofCandidate (plain [ "quarter-notes", "key-d-flat-major" ])
                        |> Expect.equal 0
            , test "counts two-note chords in one hand for Grade 1" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | maxNotesLeft = 2 }
                        |> Expect.equal 1
            , test "counts nearly six notes a second for Grade 1" <|
                \_ ->
                    Table.ofCandidate (withNotesPerMeasure 14 { quarterNotes | tempoBpm = 100 })
                        |> Expect.equal 1
            , test "does not add a grade when three demands reach Grade 1" <|
                \_ ->
                    Table.ofCandidate (withNotesPerMeasure 14 { quarterNotes | maxNotesLeft = 2, patternIds = [ "pickup" ] })
                        |> Expect.equal 1
            , test "counts a two-beat time signature without a pattern of its own for Grade 1" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | timeSignature = { beats = 2, beatType = 2 } }
                        |> Expect.equal 1
            , test "counts four notes in one hand for Grade 3" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | maxNotesLeft = 4 }
                        |> Expect.equal 3
            , test "counts sixteen notes a second for Grade 6" <|
                \_ ->
                    Table.ofCandidate (withNotesPerMeasure 64 { quarterNotes | tempoBpm = 60 })
                        |> Expect.equal 6
            , test "takes a written tempo above 160 as 160" <|
                \_ ->
                    Table.ofCandidate (withNotesPerMeasure 16 { quarterNotes | tempoBpm = 400 })
                        |> Expect.equal 4
            , test "counts a leap of two octaves for Grade 5" <|
                \_ ->
                    let
                        segment =
                            quarterNotes.segment
                    in
                    Table.ofCandidate { quarterNotes | segment = { segment | longestLeap = 24 } }
                        |> Expect.equal 5
            , test "counts an irregular tuplet of ten notes for Grade 7" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | longestIrregularTuplet = 10 }
                        |> Expect.equal 7
            , test "counts an irregular tuplet of nine notes for no grade of its own" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | longestIrregularTuplet = 9 }
                        |> Expect.equal 0
            , test "counts an unknown pattern as beyond the grades" <|
                \_ ->
                    Table.ofCandidate (plain [ "no-such-pattern" ])
                        |> Expect.equal Table.beyond
            ]
        ]
