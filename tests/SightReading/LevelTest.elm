module SightReading.LevelTest exposing (suite)

import Expect
import Fixtures
import List.Extra
import Score.KeySignature exposing (Mode(..))
import SightReading.Level as Level exposing (Fit, HandFit)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Level"
        [ keyTests
        , fitTests
        , tempoTests
        , limitTests
        , densityTests
        , plainHandsTests
        , phraseTests
        , initialTests
        , test "all lists the Initial level and then Levels 1 to 8" <|
            \_ ->
                Level.all
                    |> Expect.equal [ 0, 1, 2, 3, 4, 5, 6, 7, 8 ]
        , test "name calls the first level Initial" <|
            \_ ->
                Level.name Level.first
                    |> Expect.equal "Initial"
        , test "name calls another level by its number" <|
            \_ ->
                Level.name 3
                    |> Expect.equal "Level 3"
        , test "description gives each level its own line" <|
            \_ ->
                Level.all
                    |> List.map Level.description
                    |> List.Extra.unique
                    |> List.length
                    |> Expect.equal 9
        , test "patternIds lists the patterns a level introduces" <|
            \_ ->
                Level.patternIds 2
                    |> Expect.equal [ "key-d-major", "key-e-minor", "key-g-minor", "whole-notes", "dotted-quarter-eighth", "ties", "hands-together" ]
        , test "patternIds leaves out the patterns left out of practice" <|
            \_ ->
                Level.patternIds 1
                    |> List.member "accents"
                    |> Expect.equal False
        ]


keyTests : Test
keyTests =
    describe "bounds allows the keys of the table"
        [ test "at the Initial level" <|
            \_ ->
                keysAt 0
                    |> Expect.equal (List.sort [ ( 0, "major" ), ( -1, "minor" ) ])
        , test "at Level 1" <|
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
                Level.fits 1 [ "key-c-major", "time-4-4", "quarter-notes" ] plain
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
    { measures = 4, timeSignature = { beats = 4, beatType = 4 }, fifths = 0, mode = Nothing, maxNotesPerHand = 1, tempoBpm = 72, hands = [ tune ], ranges = [ ( 60, 67 ) ], busiestHalfNote = 4, closure = 0.1 }


{-| A tune in C major from middle C up to the G above.
-}
inC : Fit
inC =
    { plain | mode = Just Major }


{-| A hand playing quarter notes within a fifth.
-}
tune : HandFit
tune =
    Fixtures.handFit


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


limitTests : Test
limitTests =
    describe "fits, for the music in each hand,"
        [ test "takes a key signature whose mode is not found when the level allows it in both modes" <|
            \_ ->
                Level.fits 2 [] { plain | fifths = 1 }
                    |> Expect.equal True
        , test "refuses a key signature whose mode is not found when the level allows it only in one mode" <|
            \_ ->
                Level.fits 2 [] { plain | fifths = 2 }
                    |> Expect.equal False
        , test "takes a key signature the level allows in the mode found" <|
            \_ ->
                Level.fits 2 [] { plain | fifths = 2, mode = Just Major }
                    |> Expect.equal True
        , test "refuses a hand that spans more than an octave at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | span = 14 } ] }
                    |> Expect.equal False
        , test "takes a hand that spans more than an octave at Level 4" <|
            \_ ->
                Level.fits 4 [] { plain | measures = 8, hands = [ { tune | span = 14 } ] }
                    |> Expect.equal True
        , test "refuses a leap of more than an octave at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | longestLeap = 14 } ] }
                    |> Expect.equal False
        , test "refuses three leger lines at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | legerLines = 3 } ] }
                    |> Expect.equal False
        , test "refuses sixteen notes a measure at Level 3's fastest tempo" <|
            \_ ->
                Level.fits 3 [] { plain | tempoBpm = 120, hands = [ { tune | notesPerMeasure = 16 } ] }
                    |> Expect.equal False
        , test "takes sixteen notes a measure at a slow written tempo" <|
            \_ ->
                Level.fits 3 [] { plain | tempoBpm = 60, hands = [ { tune | notesPerMeasure = 16 } ] }
                    |> Expect.equal True
        , test "refuses a hand out of its usual clef at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | isInUsualClef = False } ] }
                    |> Expect.equal False
        , test "takes a hand out of its usual clef at Level 4" <|
            \_ ->
                Level.fits 4 [] { plain | measures = 8, hands = [ { tune | isInUsualClef = False } ] }
                    |> Expect.equal True
        , test "refuses music in which no hand plays four different pitches" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | distinctPitches = 3 } ] }
                    |> Expect.equal False
        , test "refuses music in which every hand plays only a few long notes" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | notesPerMeasure = 1 } ] }
                    |> Expect.equal False
        , test "refuses music in which every hand repeats two measures" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | repeatedMeasures = 2 } ] }
                    |> Expect.equal False
        , test "takes an accompanying figure under a hand that carries a tune" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ tune, { tune | distinctPitches = 3, repeatedMeasures = 3 } ] }
                    |> Expect.equal True
        ]


densityTests : Test
densityTests =
    describe "fits, for the busiest stretch and the quickest notes,"
        [ test "refuses a hand that strikes eight times within a half note at Level 3's fastest tempo" <|
            \_ ->
                Level.fits 3 [] { plain | tempoBpm = 88, hands = [ { tune | busiestHalfNote = 8 } ] }
                    |> Expect.equal False
        , test "takes a hand that strikes eight times within a half note at a slow written tempo" <|
            \_ ->
                Level.fits 3 [] { plain | tempoBpm = 60, hands = [ { tune | busiestHalfNote = 8 } ] }
                    |> Expect.equal True
        , test "refuses both hands striking twelve times within a half note at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | tempoBpm = 72, busiestHalfNote = 12, hands = [ tune, tune ] }
                    |> Expect.equal False
        , test "refuses sixteenth notes at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ { tune | shortestValue = 0.0625 } ] }
                    |> Expect.equal False
        , test "takes sixteenth notes at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | shortestValue = 0.0625 } ] }
                    |> Expect.equal True
        , test "refuses thirty-second notes at Level 7" <|
            \_ ->
                Level.fits 7 [] { plain | measures = 16, hands = [ { tune | shortestValue = 0.03125 } ] }
                    |> Expect.equal False
        , test "takes thirty-second notes at Level 8" <|
            \_ ->
                Level.fits 8 [] { plain | measures = 20, hands = [ { tune | shortestValue = 0.03125 } ] }
                    |> Expect.equal True
        ]


plainHandsTests : Test
plainHandsTests =
    describe "fits, for plain hands,"
        [ test "refuses hands that take turns off the beat at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | offBeatAlone = 0.8 }, tune ] }
                    |> Expect.equal False
        , test "takes one hand whose notes fall off the beat at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | offBeatAlone = 0.8 } ] }
                    |> Expect.equal True
        , test "refuses a hand that holds a note while it moves on at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | movesWhileHolding = 1 } ] }
                    |> Expect.equal False
        , test "takes a hand that holds a note while it moves on at Level 4" <|
            \_ ->
                Level.fits 4 [] { plain | measures = 8, hands = [ { tune | movesWhileHolding = 1 } ] }
                    |> Expect.equal True
        , test "refuses music that rests on two of four downbeats in every hand at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | silentDownbeats = 2 } ] }
                    |> Expect.equal False
        , test "takes music that rests on one of four downbeats at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | silentDownbeats = 1 } ] }
                    |> Expect.equal True
        , test "takes music in which another hand plays on the downbeats at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ { tune | silentDownbeats = 4 }, tune ] }
                    |> Expect.equal True
        , test "refuses music that ends on a note from outside the key at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | endsOnChromatic = True } ] }
                    |> Expect.equal False
        , test "refuses a lowest hand that ends on the leading note at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ tune, { tune | endsOnLeadingNote = True } ] }
                    |> Expect.equal False
        , test "takes a lowest hand that ends on the leading note where a phrase ends at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | closure = 0.4, hands = [ tune, { tune | endsOnLeadingNote = True } ] }
                    |> Expect.equal True
        , test "takes a tune over a lower hand that ends on the leading note at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ { tune | endsOnLeadingNote = True }, tune ] }
                    |> Expect.equal True
        , test "refuses a tune that rests for a third of the excerpt" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | restShare = 0.34 } ] }
                    |> Expect.equal False
        ]


phraseTests : Test
phraseTests =
    describe "fits, for where the melody starts and ends,"
        [ test "refuses a melody that starts after more than half a measure of rest at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | leadingRest = 0.75 } ] }
                    |> Expect.equal False
        , test "refuses a melody that starts on the end of the phrase before at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | startsOnTail = True } ] }
                    |> Expect.equal False
        , test "refuses a melody that ends on notes leading into the next phrase at Level 1" <|
            \_ ->
                Level.fits 1 [] { plain | hands = [ { tune | endsOnPickup = True } ] }
                    |> Expect.equal False
        , test "refuses a melody that ends in the middle of a run at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ { tune | endsMidRun = True }, accompaniment ] }
                    |> Expect.equal False
        , test "takes an accompaniment that ends in the middle of a run at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ tune, { accompaniment | endsMidRun = True } ] }
                    |> Expect.equal True
        , test "takes a melody that ends in the middle of a run at Level 4" <|
            \_ ->
                Level.fits 4 [] { plain | measures = 8, hands = [ { tune | endsMidRun = True } ] }
                    |> Expect.equal True
        , test "refuses a melody that plays one figure in three of four measures at Level 2" <|
            \_ ->
                Level.fits 2 [] { plain | hands = [ { tune | commonestFigure = 3 } ] }
                    |> Expect.equal False
        , test "takes a melody that plays one figure in three of four measures at Level 3" <|
            \_ ->
                Level.fits 3 [] { plain | hands = [ { tune | commonestFigure = 3 } ] }
                    |> Expect.equal True
        ]


{-| A hand that mostly leaps, as a bass line or a broken chord does.
-}
accompaniment : HandFit
accompaniment =
    { tune | stepwiseShare = 0.2 }


initialTests : Test
initialTests =
    describe "at the Initial level"
        [ test "bounds are Level 1's apart from keys, time signatures, and the key-note position" <|
            \_ ->
                let
                    levelOne =
                        Level.bounds 1
                in
                Level.bounds 0
                    |> Expect.equal { levelOne | keys = (Level.bounds 0).keys, timeSignatures = (Level.bounds 0).timeSignatures, needsKeyNotePosition = True }
        , test "bounds keep Level 1's span" <|
            \_ -> (Level.bounds 0).maxSpan |> Expect.equal 7
        , test "bounds keep Level 1's leap" <|
            \_ -> (Level.bounds 0).maxLeap |> Expect.equal 7
        , test "bounds allow no leger lines" <|
            \_ -> (Level.bounds 0).maxLegerLines |> Expect.equal 0
        , test "bounds keep Level 1's speed" <|
            \_ -> (Level.bounds 0).maxNotesPerSecond |> Expect.within (Expect.Absolute 1.0e-9) 3
        , test "bounds keep Level 1's busiest stretch" <|
            \_ -> (Level.bounds 0).maxPeakPerSecond |> Expect.within (Expect.Absolute 1.0e-9) 4
        , test "bounds keep Level 1's busiest stretch for both hands" <|
            \_ -> (Level.bounds 0).maxPeakBothHandsPerSecond |> Expect.within (Expect.Absolute 1.0e-9) 4.5
        , test "bounds keep Level 1's tempo band" <|
            \_ -> (Level.bounds 0).tempoBand |> Expect.equal ( 60, 72 )
        , test "bounds keep Level 1's timing tolerance" <|
            \_ -> (Level.bounds 0).timingToleranceBeats |> Expect.within (Expect.Absolute 1.0e-9) 0.5
        , test "bounds keep Level 1's look time" <|
            \_ -> (Level.bounds 0).lookTimeSeconds |> Expect.equal 30
        , test "bounds keep eighth notes as the shortest value" <|
            \_ -> (Level.bounds 0).shortestValue |> Expect.within (Expect.Absolute 1.0e-9) 0.125
        , test "bounds allow one note at a time in each hand" <|
            \_ -> (Level.bounds 0).maxNotesPerHand |> Expect.equal 1
        , test "bounds ask for usual clefs, plain hands, and a varied melody" <|
            \_ -> [ (Level.bounds 0).needsUsualClefs, (Level.bounds 0).needsPlainHands, (Level.bounds 0).needsVariedMelody ] |> Expect.equal [ True, True, True ]
        , test "bounds allow only 2/4 and 4/4" <|
            \_ -> (Level.bounds 0).timeSignatures |> Expect.equal [ { beats = 2, beatType = 4 }, { beats = 4, beatType = 4 } ]
        , test "bounds take four or eight measures" <|
            \_ -> (Level.bounds 0).lengths |> Expect.equal [ 4, 8 ]
        , test "newKeys gives C major and D minor" <|
            \_ -> Level.newKeys 0 |> Expect.equal [ ( 0, Major ), ( -1, Minor ) ]
        , test "newKeys at Level 1 gives G and F major and A minor" <|
            \_ -> Level.newKeys 1 |> Expect.equal [ ( 1, Major ), ( -1, Major ), ( 0, Minor ) ]
        , test "fits refuses a hand that reaches the sixth above the key note" <|
            \_ ->
                Level.fits 0 [] { inC | ranges = [ ( 60, 69 ) ] }
                    |> Expect.equal False
        , test "fits refuses music when one of two hands leaves the position" <|
            \_ ->
                Level.fits 0 [] { inC | hands = [ tune, tune ], ranges = [ ( 60, 67 ), ( 52, 59 ) ] }
                    |> Expect.equal False
        , test "fits takes two hands each in the position, an octave or more apart" <|
            \_ ->
                Level.fits 0 [] { inC | hands = [ tune, tune ], ranges = [ ( 60, 67 ), ( 48, 55 ) ] }
                    |> Expect.equal True
        , test "fits refuses D minor music in C major's position" <|
            \_ ->
                Level.fits 0 [] { inC | fifths = -1, mode = Just Minor, ranges = [ ( 60, 67 ) ] }
                    |> Expect.equal False
        , test "fits refuses A minor" <|
            \_ ->
                Level.fits 0 [] { inC | mode = Just Minor, ranges = [ ( 57, 64 ) ] }
                    |> Expect.equal False
        , test "bounds do not ask for the key-note position at Level 1" <|
            \_ ->
                (Level.bounds 1).needsKeyNotePosition
                    |> Expect.equal False
        , test "fits takes four measures of 4/4 in C major from the key note up to the fifth" <|
            \_ ->
                Level.fits 0 [ "key-c-major", "time-4-4", "quarter-notes" ] inC
                    |> Expect.equal True
        , test "fits takes the position from the key note an octave higher" <|
            \_ ->
                Level.fits 0 [] { inC | ranges = [ ( 72, 79 ) ] }
                    |> Expect.equal True
        , test "fits takes a hand that plays only part of the position" <|
            \_ ->
                Level.fits 0 [] { inC | ranges = [ ( 62, 65 ) ] }
                    |> Expect.equal True
        , test "fits refuses a hand in another five-finger position" <|
            \_ ->
                Level.fits 0 [] { inC | ranges = [ ( 62, 69 ) ] }
                    |> Expect.equal False
        , test "fits refuses a hand that reaches below the key note" <|
            \_ ->
                Level.fits 0 [] { inC | ranges = [ ( 59, 64 ) ] }
                    |> Expect.equal False
        , test "fits takes a tune of three different pitches" <|
            \_ ->
                Level.fits 0 [] { inC | hands = [ { tune | distinctPitches = 3 } ] }
                    |> Expect.equal True
        , test "fits refuses a tune of two different pitches" <|
            \_ ->
                Level.fits 0 [] { inC | hands = [ { tune | distinctPitches = 2 } ] }
                    |> Expect.equal False
        , test "fits takes D minor from D up to A" <|
            \_ ->
                Level.fits 0 [] { inC | fifths = -1, mode = Just Minor, ranges = [ ( 50, 57 ) ] }
                    |> Expect.equal True
        , test "fits refuses an excerpt whose key is not found" <|
            \_ ->
                Level.fits 0 [] plain
                    |> Expect.equal False
        , test "fits refuses G major" <|
            \_ ->
                Level.fits 0 [] { inC | fifths = 1, ranges = [ ( 67, 74 ) ] }
                    |> Expect.equal False
        , test "fits refuses 3/4" <|
            \_ ->
                Level.fits 0 [] { inC | timeSignature = { beats = 3, beatType = 4 } }
                    |> Expect.equal False
        , test "fits takes eight measures of 2/4" <|
            \_ ->
                Level.fits 0 [] { inC | timeSignature = { beats = 2, beatType = 4 }, measures = 8 }
                    |> Expect.equal True
        , test "fits refuses a pattern introduced at Level 1" <|
            \_ ->
                Level.fits 0 [ "dotted-half-notes" ] inC
                    |> Expect.equal False
        , test "fits at Level 1 takes a hand in another five-finger position" <|
            \_ ->
                Level.fits 1 [] { inC | ranges = [ ( 62, 69 ) ] }
                    |> Expect.equal True
        , test "fits at Level 1 takes 3/4" <|
            \_ ->
                Level.fits 1 [] { inC | timeSignature = { beats = 3, beatType = 4 } }
                    |> Expect.equal True
        , test "tempoFor keeps to Level 1's band" <|
            \_ ->
                Level.tempoFor 0 120
                    |> Expect.equal 72
        , test "patternIds lists the patterns met first" <|
            \_ ->
                Level.patternIds 0
                    |> Expect.equal [ "key-c-major", "key-d-minor", "time-4-4", "time-2-4", "half-notes", "quarter-notes", "eighth-notes", "whole-measure-rests" ]
        ]
