module SightReading.LevelTest exposing (suite)

import Expect
import List.Extra
import Score.KeySignature exposing (Mode(..))
import SightReading.Level as Level exposing (Fit)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Level"
        [ keyTests
        , fitTests
        , tempoTests
        , test "description gives each level its own line" <|
            \_ ->
                List.range 1 Level.count
                    |> List.map Level.description
                    |> List.Extra.unique
                    |> List.length
                    |> Expect.equal 8
        , test "patternIds lists the patterns a level introduces" <|
            \_ ->
                Level.patternIds 2
                    |> Expect.equal [ "key-two-sharps", "key-two-flats", "whole-notes", "dotted-quarter-eighth", "ties", "hands-together" ]
        , test "patternIds leaves out the patterns left out of practice" <|
            \_ ->
                Level.patternIds 1
                    |> List.member "accents"
                    |> Expect.equal False
        ]


keyTests : Test
keyTests =
    describe "bounds allows the keys of the table"
        [ test "at Level 1" <|
            \_ ->
                keysAt 1
                    |> Expect.equal (List.sort [ ( 0, "major" ), ( 1, "major" ), ( -1, "major" ), ( 0, "minor" ), ( -1, "minor" ) ])
        , test "at Level 3" <|
            \_ ->
                keysAt 3
                    |> Expect.equal (List.sort levelThreeKeys)
        , test "at Level 5" <|
            \_ ->
                keysAt 5
                    |> Expect.equal (List.sort (levelThreeKeys ++ [ ( 4, "major" ), ( -4, "major" ), ( 3, "minor" ), ( -3, "minor" ) ]))
        , test "at Level 8" <|
            \_ ->
                keysAt 8
                    |> Expect.equal (List.sort (levelThreeKeys ++ [ ( 4, "major" ), ( -4, "major" ), ( 3, "minor" ), ( -3, "minor" ), ( 4, "minor" ), ( -4, "minor" ), ( 5, "major" ), ( -5, "major" ) ]))
        ]


levelThreeKeys : List ( Int, String )
levelThreeKeys =
    [ ( 0, "major" ), ( 1, "major" ), ( -1, "major" ), ( 0, "minor" ), ( -1, "minor" ), ( 2, "major" ), ( 1, "minor" ), ( -2, "minor" ), ( 3, "major" ), ( -2, "major" ), ( -3, "major" ), ( 2, "minor" ) ]


keysAt : Int -> List ( Int, String )
keysAt level =
    (Level.bounds level).keys
        |> List.map
            (\( fifths, mode ) ->
                ( fifths
                , if mode == Minor then
                    "minor"

                  else
                    "major"
                )
            )
        |> List.sort


fitTests : Test
fitTests =
    describe "fits"
        [ test "takes four measures of 4/4 in C at Level 1" <|
            \_ ->
                Level.fits 1 [ "key-no-sharps-or-flats", "time-4-4", "quarter-notes" ] plain
                    |> Expect.equal True
        , test "refuses a dotted quarter at Level 1" <|
            \_ ->
                Level.fits 1 [ "dotted-quarter-eighth" ] plain
                    |> Expect.equal False
        , test "takes a dotted quarter at Level 2" <|
            \_ ->
                Level.fits 2 [ "dotted-quarter-eighth" ] plain
                    |> Expect.equal True
        , test "takes 3/8 at Level 3" <|
            \_ ->
                Level.fits 3 [ "time-3-8" ] inThreeEight
                    |> Expect.equal True
        , test "refuses 3/8 at Level 2" <|
            \_ ->
                Level.fits 2 [ "time-3-8" ] inThreeEight
                    |> Expect.equal False
        , test "refuses an unknown pattern id" <|
            \_ ->
                Level.fits 8 [ "kazoo-solo" ] plain
                    |> Expect.equal False
        , test "accepts four measures of 2/4 at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | timeSignature = { beats = 2, beatType = 4 } }
                    |> Expect.equal True
        , test "accepts eight measures of 2/4 at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | timeSignature = { beats = 2, beatType = 4 }, measures = 8 }
                    |> Expect.equal True
        , test "refuses six measures of 2/4 at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | timeSignature = { beats = 2, beatType = 4 }, measures = 6 }
                    |> Expect.equal False
        , test "refuses eight measures of 3/4 at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | timeSignature = { beats = 3, beatType = 4 }, measures = 8 }
                    |> Expect.equal False
        , test "refuses two notes in one hand at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | maxNotesPerHand = 2 }
                    |> Expect.equal False
        , test "refuses a key the level does not allow" <|
            \_ ->
                Level.fits 1 [] { plain | fifths = 2 }
                    |> Expect.equal False
        ]


plain : Fit
plain =
    { measures = 4, timeSignature = { beats = 4, beatType = 4 }, fifths = 0, mode = Nothing, maxNotesPerHand = 1 }


inThreeEight : Fit
inThreeEight =
    { plain | timeSignature = { beats = 3, beatType = 8 } }


tempoTests : Test
tempoTests =
    describe "tempoFor"
        [ test "caps a fast written tempo at the top of the level's band" <|
            \_ ->
                Level.tempoFor 1 120
                    |> Expect.equal 72
        , test "keeps a written tempo slower than the band" <|
            \_ ->
                Level.tempoFor 1 50
                    |> Expect.equal 50
        , test "keeps the written tempo at Level 8" <|
            \_ ->
                Level.tempoFor 8 200
                    |> Expect.equal 200
        ]
