module Score.CadencesTest exposing (suite)

import Expect
import MeasureFixtures exposing (Bar, chords, measuresOf, stepsOf)
import Score.Cadences as Cadences exposing (Cadence)
import Score.Key as Key
import Score.Outline as Outline
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Score.Cadences.find"
        [ test "finds the tonic chord arriving after the dominant chord in the fourth bar" <|
            \_ ->
                find closingPhrase
                    |> List.map .measure
                    |> Expect.equal [ 3 ]
        , test "finds the cadence in the key the music is in" <|
            \_ ->
                find closingPhrase
                    |> List.map (.key >> Key.name)
                    |> Expect.equal [ "C major" ]
        , test "ignores the tonic chord arriving after another chord" <|
            \_ ->
                find (List.take 2 closingPhrase ++ [ subdominant, tonic ])
                    |> Expect.equal []
        , test "ignores a cadence with too few signs of closing" <|
            \_ ->
                find (List.take 3 closingPhrase ++ [ busyTonic ] ++ List.map (always busyTonic) (List.range 1 4))
                    |> Expect.equal []
        ]


find : List Bar -> List Cadence
find bars =
    Cadences.find (Outline.build (measuresOf bars) (stepsOf bars))


{-| Four bars in C major: tonic, subdominant, dominant, tonic.
-}
closingPhrase : List Bar
closingPhrase =
    [ tonic
    , subdominant
    , chords [ ( ( 0, 2 ), [ 65, 71, 74 ], [ 43 ] ), ( ( 2, 2 ), [ 62, 67, 71 ], [ 43 ] ) ]
    , tonic
    ]


tonic : Bar
tonic =
    chords [ ( ( 0, 4 ), [ 64, 67, 72 ], [ 48 ] ) ]


subdominant : Bar
subdominant =
    chords [ ( ( 0, 4 ), [ 65, 69, 72 ], [ 53 ] ) ]


{-| A tonic chord whose melody, a third above the tonic, moves on at once over a moving bass.
-}
busyTonic : Bar
busyTonic =
    chords [ ( ( 0, 1 ), [ 67, 76 ], [ 48 ] ), ( ( 1, 1 ), [ 77 ], [ 50 ] ), ( ( 2, 1 ), [ 79 ], [ 52 ] ), ( ( 3, 1 ), [ 77 ], [ 53 ] ) ]
