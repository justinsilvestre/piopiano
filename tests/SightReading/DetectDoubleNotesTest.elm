module SightReading.DetectDoubleNotesTest exposing (suite)

import Expect
import Fixtures exposing (lasting, step)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)
import SightReading.Pattern as Pattern exposing (NoteRef)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "double-notes and two-note-chords, through Pattern.covers"
        [ describe "a run of three eighth-note thirds in one hand"
            [ test "is covered by double-notes" <|
                \_ ->
                    Pattern.covers "double-notes" (run 0.125 [ ( 60, 64 ), ( 62, 65 ), ( 64, 67 ) ])
                        |> Expect.equal (List.concatMap pairRefs [ ( 0, ( 60, 64 ) ), ( 1, ( 62, 65 ) ), ( 2, ( 64, 67 ) ) ])
            , test "is not covered by two-note-chords" <|
                \_ ->
                    Pattern.covers "two-note-chords" (run 0.125 [ ( 60, 64 ), ( 62, 65 ), ( 64, 67 ) ])
                        |> Expect.equal []
            ]
        , describe "a run of three eighth-note sixths"
            [ test "is covered by double-notes" <|
                \_ ->
                    Pattern.covers "double-notes" (run 0.125 [ ( 60, 69 ), ( 62, 70 ), ( 64, 72 ) ])
                        |> List.length
                        |> Expect.equal 6
            ]
        , describe "a run of only two thirds"
            [ test "is left to two-note-chords" <|
                \_ ->
                    Pattern.covers "double-notes" (run 0.125 [ ( 60, 64 ), ( 62, 65 ) ])
                        |> Expect.equal []
            ]
        , describe "a run of quarter-note thirds"
            [ test "is left to two-note-chords" <|
                \_ ->
                    Pattern.covers "double-notes" (run 0.25 [ ( 60, 64 ), ( 62, 65 ), ( 64, 67 ) ])
                        |> Expect.equal []
            , test "stays covered by two-note-chords" <|
                \_ ->
                    Pattern.covers "two-note-chords" (run 0.25 [ ( 60, 64 ), ( 62, 65 ), ( 64, 67 ) ])
                        |> List.length
                        |> Expect.equal 6
            ]
        , describe "a run of eighth-note fifths"
            [ test "is not covered by double-notes" <|
                \_ ->
                    Pattern.covers "double-notes" (run 0.125 [ ( 60, 67 ), ( 62, 69 ), ( 64, 71 ) ])
                        |> Expect.equal []
            ]
        , describe "thirds broken by a gap"
            [ test "are not covered by double-notes" <|
                \_ ->
                    Pattern.covers "double-notes" (withGap (run 0.125 [ ( 60, 64 ), ( 62, 65 ), ( 64, 67 ) ]))
                        |> Expect.equal []
            ]
        , describe "a run followed by a held third"
            [ test "leaves the held third to two-note-chords" <|
                \_ ->
                    Pattern.covers "two-note-chords" (run 0.125 [ ( 60, 64 ), ( 62, 65 ), ( 64, 67 ) ] ++ [ held 3 0.375 ])
                        |> Expect.equal [ ref 3 72, ref 3 76 ]
            ]
        ]


run : Float -> List ( Int, Int ) -> List Step
run length intervals =
    List.indexedMap (\index pair -> step index (toFloat index * length) (pairNotes length pair)) intervals


withGap : List Step -> List Step
withGap steps =
    List.indexedMap
        (\index each ->
            if index == 2 then
                { each | timestamp = each.timestamp + 0.5 }

            else
                each
        )
        steps


held : Int -> Float -> Step
held index timestamp =
    step index timestamp (pairNotes 0.5 ( 72, 76 ))


pairNotes : Float -> ( Int, Int ) -> List Note
pairNotes length ( low, high ) =
    [ lasting length RightHand low, lasting length RightHand high ]


pairRefs : ( Int, ( Int, Int ) ) -> List NoteRef
pairRefs ( index, ( low, high ) ) =
    [ ref index low, ref index high ]


ref : Int -> Int -> NoteRef
ref stepIndex midi =
    { stepIndex = stepIndex, midi = midi }
