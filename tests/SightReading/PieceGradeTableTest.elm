module SightReading.PieceGradeTableTest exposing (suite)

import Expect
import Fixtures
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
                        |> List.filter (\entry -> String.isEmpty entry.reason && Maybe.map (.level >> max 1) (Pattern.byId entry.patternId) /= Just entry.grade)
                        |> List.map .patternId
                        |> Expect.equal []
            , test "count three-note chords for Grade 2" <|
                \_ ->
                    Table.ofPattern "three-part-chords"
                        |> Expect.equal 2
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
            , test "counts a key with two flats for Grade 2" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | fifths = -2 }
                        |> Expect.equal 2
            , test "counts a key with four sharps for Grade 5" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | fifths = 4 }
                        |> Expect.equal 5
            , test "counts a key with five flats for Grade 6" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | fifths = -5 }
                        |> Expect.equal 6
            , test "counts a key pattern for no grade of its own" <|
                \_ ->
                    Table.ofCandidate (plain [ "quarter-notes", "key-d-flat-major" ])
                        |> Expect.equal 1
            , test "counts a key with six sharps for Grade 7" <|
                \_ ->
                    Table.ofCandidate { quarterNotes | fifths = 6 }
                        |> Expect.equal 7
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
            , test "counts an unknown pattern as beyond the grades" <|
                \_ ->
                    Table.ofCandidate (plain [ "no-such-pattern" ])
                        |> Expect.equal Table.beyond
            ]
        ]
