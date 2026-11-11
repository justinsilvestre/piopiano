module SightReading.DetectRhythmTest exposing (suite)

import Expect
import Fixtures exposing (articulated, handRest, inTime, note, resting, step, tied, valued)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Articulation(..), NoteValue(..))
import Score.Step exposing (Note, Rest, Step, Tremolo(..))
import SightReading.Pattern as Pattern exposing (NoteRef)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.DetectRhythm, through Pattern.covers"
        [ keyTests
        , timeTests
        , valueTests
        , dottedPairTests
        , tieTests
        , restTests
        , articulationTests
        , ornamentTests
        ]


keyTests : Test
keyTests =
    describe "key-signature patterns"
        [ describe "cover the struck notes in their key"
            (List.map
                (\( id, fifths ) ->
                    test id <|
                        \_ ->
                            Pattern.covers id [ inKey fifths (step 0 0 [ note RightHand 67 ]), inKey fifths (step 1 0.25 [ tied RightHand 67 ]) ]
                                |> Expect.equal [ ref 0 67 ]
                )
                [ ( "key-no-sharps-or-flats", 0 ), ( "key-one-sharp", 1 ), ( "key-one-flat", -1 ), ( "key-two-sharps", 2 ), ( "key-two-flats", -2 ), ( "key-three-sharps", 3 ), ( "key-three-flats", -3 ) ]
            )
        , test "cover nothing in another key" <|
            \_ ->
                Pattern.covers "key-one-sharp" [ step 0 0 [ note RightHand 67 ] ]
                    |> Expect.equal []
        ]


timeTests : Test
timeTests =
    describe "time-signature patterns"
        [ describe "cover the struck notes in their time"
            (List.map
                (\( id, beats, beatType ) ->
                    test id <|
                        \_ ->
                            Pattern.covers id [ inTime beats beatType (step 0 0 [ note RightHand 60, note LeftHand 48 ]) ]
                                |> Expect.equal [ ref 0 48, ref 0 60 ]
                )
                [ ( "time-4-4", 4, 4 ), ( "time-3-4", 3, 4 ), ( "time-2-4", 2, 4 ), ( "time-3-8", 3, 8 ) ]
            )
        , test "cover nothing in another time" <|
            \_ ->
                Pattern.covers "time-3-4" [ step 0 0 [ note RightHand 60 ] ]
                    |> Expect.equal []
        ]


valueTests : Test
valueTests =
    describe "note-value patterns"
        [ describe "cover only the notes of their value and dots"
            (List.map
                (\( id, value, dots ) ->
                    test id <|
                        \_ ->
                            Pattern.covers id [ step 0 0 [ valued value dots RightHand 60, valued value (1 - dots) RightHand 64 ] ]
                                |> Expect.equal [ ref 0 60 ]
                )
                [ ( "whole-notes", Whole, 0 ), ( "half-notes", Half, 0 ), ( "dotted-half-notes", Half, 1 ), ( "quarter-notes", Quarter, 0 ), ( "eighth-notes", Eighth, 0 ), ( "sixteenth-notes", Sixteenth, 0 ) ]
            )
        , test "thirty-second-notes covers thirty-second notes, dotted or not" <|
            \_ ->
                Pattern.covers "thirty-second-notes" [ step 0 0 [ valued ThirtySecond 0 RightHand 60, valued ThirtySecond 1 RightHand 64, valued Sixteenth 0 RightHand 67 ] ]
                    |> Expect.equal [ ref 0 60, ref 0 64 ]
        , test "cover no note with a tremolo" <|
            \_ ->
                Pattern.covers "half-notes" [ step 0 0 [ withTremolo (valued Half 0 RightHand 60) ] ]
                    |> Expect.equal []
        , test "cover nothing without notes of their value" <|
            \_ ->
                Pattern.covers "quarter-notes" [ step 0 0 [ valued Eighth 0 RightHand 60 ] ]
                    |> Expect.equal []
        ]


dottedPairTests : Test
dottedPairTests =
    describe "dotted-pair patterns"
        [ test "dotted-quarter-eighth covers a dotted quarter and the eighth after it in the same hand" <|
            \_ ->
                Pattern.covers "dotted-quarter-eighth"
                    [ step 0 0 [ valued Quarter 1 RightHand 67, valued Half 0 LeftHand 48 ]
                    , step 1 0.375 [ valued Eighth 0 RightHand 69 ]
                    ]
                    |> Expect.equal [ ref 0 67, ref 1 69 ]
        , test "dotted-quarter-eighth covers nothing when the eighth is in the other hand" <|
            \_ ->
                Pattern.covers "dotted-quarter-eighth"
                    [ step 0 0 [ valued Quarter 1 RightHand 67 ]
                    , step 1 0.375 [ valued Eighth 0 LeftHand 48 ]
                    ]
                    |> Expect.equal []
        , test "dotted-eighth-sixteenth covers a dotted eighth and the sixteenth after it" <|
            \_ ->
                Pattern.covers "dotted-eighth-sixteenth"
                    [ step 0 0 [ valued Eighth 1 RightHand 67 ]
                    , step 1 0.1875 [ valued Sixteenth 0 RightHand 69 ]
                    ]
                    |> Expect.equal [ ref 0 67, ref 1 69 ]
        , test "dotted-eighth-sixteenth covers nothing when an eighth follows the dotted eighth" <|
            \_ ->
                Pattern.covers "dotted-eighth-sixteenth"
                    [ step 0 0 [ valued Eighth 1 RightHand 67 ]
                    , step 1 0.1875 [ valued Eighth 0 RightHand 69 ]
                    ]
                    |> Expect.equal []
        ]


tieTests : Test
tieTests =
    describe "ties"
        [ test "covers the note that starts each tie" <|
            \_ ->
                Pattern.covers "ties" [ step 0 0 [ note RightHand 60, note LeftHand 48 ], step 1 0.25 [ tied RightHand 60, note LeftHand 50 ] ]
                    |> Expect.equal [ ref 0 60 ]
        , test "covers nothing when a pitch is struck again without a tie" <|
            \_ ->
                Pattern.covers "ties" [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ note RightHand 60 ] ]
                    |> Expect.equal []
        ]


restTests : Test
restTests =
    describe "rest patterns"
        [ describe "cover the first notes the resting hand strikes after the rest"
            (List.map
                (\( id, rest ) ->
                    test id <|
                        \_ ->
                            Pattern.covers id
                                [ resting 0 0 [ rest ]
                                , step 1 0.5 [ note RightHand 60, note LeftHand 48 ]
                                , step 2 0.75 [ note LeftHand 50 ]
                                ]
                                |> Expect.equal [ ref 1 48 ]
                )
                [ ( "whole-measure-rests", wholeMeasure (handRest LeftHand Whole) ), ( "half-rests", handRest LeftHand Half ), ( "quarter-rests", handRest LeftHand Quarter ), ( "eighth-rests", handRest LeftHand Eighth ) ]
            )
        , test "cover nothing when the hand does not play again" <|
            \_ ->
                Pattern.covers "half-rests" [ step 0 0 [ note RightHand 60 ], resting 1 0.5 [ handRest RightHand Half ] ]
                    |> Expect.equal []
        , test "half-rests cover nothing for a whole-measure rest" <|
            \_ ->
                Pattern.covers "half-rests" [ inTime 2 4 (resting 0 0 [ wholeMeasure (handRest LeftHand Half) ]), step 1 1 [ note LeftHand 48 ] ]
                    |> Expect.equal []
        , test "whole-measure-rests cover nothing for a rest that fills a pickup measure" <|
            \_ ->
                Pattern.covers "whole-measure-rests" [ resting 0 0 [ wholeMeasure (handRest LeftHand Quarter) ], step 1 0.25 [ note LeftHand 48 ] ]
                    |> Expect.equal []
        , test "quarter-rests cover a quarter rest that fills a pickup measure" <|
            \_ ->
                Pattern.covers "quarter-rests" [ resting 0 0 [ wholeMeasure (handRest LeftHand Quarter) ], step 1 0.25 [ note LeftHand 48 ] ]
                    |> Expect.equal [ ref 1 48 ]
        , test "cover the first notes, in the order of the steps, at a step after the rest by index" <|
            \_ ->
                Pattern.covers "quarter-rests"
                    [ resting 5 0 [ handRest RightHand Quarter ]
                    , step 2 0.25 [ note RightHand 60 ]
                    , step 9 0.5 [ note RightHand 62 ]
                    , step 7 0.75 [ note RightHand 64 ]
                    ]
                    |> Expect.equal [ ref 9 62 ]
        , test "cover the notes after each of several rests" <|
            \_ ->
                Pattern.covers "quarter-rests"
                    [ resting 0 0 [ handRest RightHand Quarter ]
                    , step 1 0.25 [ note RightHand 60 ]
                    , resting 2 0.5 [ handRest RightHand Quarter ]
                    , step 3 0.75 [ note RightHand 62 ]
                    ]
                    |> Expect.equal [ ref 1 60, ref 3 62 ]
        ]


articulationTests : Test
articulationTests =
    describe "articulation patterns"
        [ test "staccato covers the notes marked staccato" <|
            \_ ->
                Pattern.covers "staccato" [ step 0 0 [ articulated [ Staccato ] RightHand 60, note RightHand 64 ] ]
                    |> Expect.equal [ ref 0 60 ]
        , test "accents covers the notes marked with an accent" <|
            \_ ->
                Pattern.covers "accents" [ step 0 0 [ articulated [ Staccato, Accent ] RightHand 60 ] ]
                    |> Expect.equal [ ref 0 60 ]
        , test "accents covers nothing without accents" <|
            \_ ->
                Pattern.covers "accents" [ step 0 0 [ articulated [ Staccato ] RightHand 60 ] ]
                    |> Expect.equal []
        ]


ornamentTests : Test
ornamentTests =
    describe "ornaments"
        [ test "covers a note with a tremolo, since a tremolo is written as an ornament" <|
            \_ ->
                Pattern.covers "ornaments" [ step 0 0 [ withTremolo (valued Half 0 RightHand 60), valued Half 0 RightHand 64 ] ]
                    |> Expect.equal [ ref 0 60 ]
        ]


withTremolo : Note -> Note
withTremolo given =
    { given | tremolo = Just Repeated }


inKey : Int -> Step -> Step
inKey fifths given =
    { given | keySignature = { fifths = fifths, mode = Nothing } }


wholeMeasure : Rest -> Rest
wholeMeasure rest =
    { rest | wholeMeasure = True }


ref : Int -> Int -> NoteRef
ref stepIndex midi =
    { stepIndex = stepIndex, midi = midi }
