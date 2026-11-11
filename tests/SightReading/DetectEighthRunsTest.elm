module SightReading.DetectEighthRunsTest exposing (suite)

import Expect
import Fixtures exposing (step, valued)
import PartFixtures
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note, Step)
import SightReading.Pattern as Pattern exposing (NoteRef)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "eighth-notes and eighth-note-runs, through Pattern.covers"
        [ describe "four eighth notes in a row in one hand"
            [ test "are covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" (eighths [ 60, 62, 64, 65 ])
                        |> Expect.equal [ ref 0 60, ref 1 62, ref 2 64, ref 3 65 ]
            , test "are not covered by eighth-notes" <|
                \_ ->
                    Pattern.covers "eighth-notes" (eighths [ 60, 62, 64, 65 ])
                        |> Expect.equal []
            ]
        , describe "three eighth notes in a row"
            [ test "are not covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" (eighths [ 60, 62, 64 ])
                        |> Expect.equal []
            , test "are covered by eighth-notes" <|
                \_ ->
                    Pattern.covers "eighth-notes" (eighths [ 60, 62, 64 ])
                        |> List.length
                        |> Expect.equal 3
            ]
        , describe "eighth notes with a chord among them"
            [ test "count the chord as one note of the run" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" (eighthsAt [ ( 0, [ 60 ] ), ( 0.125, [ 64, 67 ] ), ( 0.25, [ 62 ] ), ( 0.375, [ 60 ] ) ])
                        |> List.length
                        |> Expect.equal 5
            ]
        , describe "two pairs of eighth notes with a gap between them"
            [ test "are not covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" (eighthsAt [ ( 0, [ 60 ] ), ( 0.125, [ 62 ] ), ( 0.5, [ 64 ] ), ( 0.625, [ 65 ] ) ])
                        |> Expect.equal []
            ]
        , describe "eighth notes broken by a quarter note"
            [ test "are not covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" (brokenBy (valued Quarter 0 RightHand 67))
                        |> Expect.equal []
            ]
        , describe "eighth notes broken by a tie"
            [ test "are not covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" (brokenBy (tiedOn (valued Eighth 0 RightHand 67)))
                        |> Expect.equal []
            ]
        , describe "eighth notes in the two hands taking turns"
            [ test "are not covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs"
                        [ step 0 0 [ eighth RightHand 60 ], step 1 0.125 [ eighth LeftHand 48 ], step 2 0.25 [ eighth RightHand 62 ], step 3 0.375 [ eighth LeftHand 50 ] ]
                        |> Expect.equal []
            ]
        , describe "runs that cross barlines"
            [ test "are covered by eighth-note-runs" <|
                \_ ->
                    Pattern.covers "eighth-note-runs" PartFixtures.eighthRuns
                        |> List.length
                        |> Expect.equal 16
            ]
        , describe "a tied eighth note before a run"
            [ test "is covered by eighth-notes" <|
                \_ ->
                    Pattern.covers "eighth-notes" (step 0 0 [ tiedOn (valued Eighth 0 RightHand 59) ] :: List.map (\each -> { each | index = each.index + 1, timestamp = each.timestamp + 0.25 }) (eighths [ 60, 62, 64, 65 ]))
                        |> Expect.equal [ ref 0 59 ]
            ]
        ]


eighth : Hand -> Int -> Note
eighth =
    valued Eighth 0


{-| An eighth note whose sound carries on through a tie into the next eighth.
-}
tiedOn : Note -> Note
tiedOn note =
    { note | durationWholeNotes = 0.25 }


eighths : List Int -> List Step
eighths midis =
    eighthsAt (List.indexedMap (\position midi -> ( toFloat position * 0.125, [ midi ] )) midis)


eighthsAt : List ( Float, List Int ) -> List Step
eighthsAt strikes =
    List.indexedMap (\index ( time, midis ) -> step index time (List.map (eighth RightHand) midis)) strikes


{-| Two eighth notes, the given note, and two more eighth notes, each starting where the one before ends.
-}
brokenBy : Note -> List Step
brokenBy note =
    [ step 0 0 [ eighth RightHand 60 ]
    , step 1 0.125 [ eighth RightHand 62 ]
    , step 2 0.25 [ note ]
    , step 3 (0.25 + note.durationWholeNotes) [ eighth RightHand 64 ]
    , step 4 (0.375 + note.durationWholeNotes) [ eighth RightHand 65 ]
    ]


ref : Int -> Int -> NoteRef
ref stepIndex midi =
    { stepIndex = stepIndex, midi = midi }
