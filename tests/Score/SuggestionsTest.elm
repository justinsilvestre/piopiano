module Score.SuggestionsTest exposing (suite)

import Expect
import MeasureFixtures exposing (Bar, bar, chords, measuresOf, stepsOf, transposed, withBarline, withEnding, withFifths, withRepeatEnd, withRepeatStart)
import Score.Key exposing (Letter(..))
import Score.KeySignature exposing (Mode(..))
import Score.Measure exposing (Barline(..))
import Score.Suggestions as Suggestions exposing (Reason(..), Suggestion)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Score.Suggestions.suggest"
        [ describe "for a theme, a contrasting part after a double bar, and the theme in another key and then as written"
            [ test "covers the whole piece in consecutive sections" <|
                \_ ->
                    suggest rondo
                        |> List.map (\suggestion -> ( suggestion.first, suggestion.last ))
                        |> Expect.equal [ ( 0, 3 ), ( 4, 7 ), ( 8, 11 ), ( 12, 15 ) ]
            , test "names the sections after their material" <|
                \_ ->
                    suggest rondo
                        |> List.map Suggestions.formLabel
                        |> Expect.equal [ "A", "B", "A′", "A" ]
            , test "gives the double bar as the reason for the second section" <|
                \_ ->
                    suggest rondo
                        |> List.drop 1
                        |> List.head
                        |> Maybe.map (.reasons >> List.member AfterDoubleBar)
                        |> Expect.equal (Just True)
            , test "gives the transposed return as the reason for the third section" <|
                \_ ->
                    suggest rondo
                        |> List.drop 2
                        |> List.head
                        |> Maybe.map .reasons
                        |> Expect.equal (Just [ Returns { first = 0, last = 3, shift = 7 } ])
            ]
        , test "starts a section where the key signature changes" <|
            \_ ->
                suggest (List.take 4 (scale 8) ++ List.map (withFifths 1) (List.drop 4 (scale 8)))
                    |> List.map .reasons
                    |> Expect.equal [ [], [ KeySignatureChanges ] ]
        , test "starts a section after a strong cadence" <|
            \_ ->
                suggest (closingPhrase ++ scale 4)
                    |> List.map .reasons
                    |> Expect.equal [ [], [ AfterCadence { tonic = { letter = C, alteration = 0 }, mode = Major } ] ]
        , describe "for a repeated passage closed by a first ending and a second ending, followed by a start-repeat sign"
            [ test "begins no section on either ending" <|
                \_ ->
                    suggest repeatWithEndings
                        |> List.filter (\suggestion -> suggestion.first == 4 || suggestion.first == 5)
                        |> Expect.equal []
            , test "begins a section at the start-repeat sign" <|
                \_ ->
                    suggest repeatWithEndings
                        |> List.map .first
                        |> Expect.equal [ 0, 6 ]
            , test "gives the endings and the start-repeat sign as the reasons for that section" <|
                \_ ->
                    suggest repeatWithEndings
                        |> List.drop 1
                        |> List.map .reasons
                        |> Expect.equal [ [ AfterEndings, AtRepeatSign ] ]
            ]
        , test "moves a section that would begin on an ending after a cadence to the measure after the ending" <|
            \_ ->
                suggest (closingPhrase ++ List.map (withEnding 1) (List.take 1 (scale 4)) ++ List.drop 1 (scale 4))
                    |> List.map .first
                    |> Expect.equal [ 0, 5 ]
        , test "leaves out a place that would make a section of one measure" <|
            \_ ->
                suggest (withBarline Double (bar [ ( 0, [ 60 ] ) ]) :: scale 5)
                    |> Expect.equal []
        , test "suggests nothing when the score shows nothing to divide it by" <|
            \_ ->
                suggest (scale 8)
                    |> Expect.equal []
        ]


suggest : List Bar -> List Suggestion
suggest bars =
    Suggestions.suggest (measuresOf bars) (stepsOf bars)


rondo : List Bar
rondo =
    List.concat
        [ List.take 3 theme
        , List.map (withBarline Double) (List.drop 3 theme)
        , contrast
        , List.map (transposed 7) theme
        , theme
        ]


theme : List Bar
theme =
    [ bar [ ( 0, [ 60 ] ), ( 1, [ 64 ] ), ( 2, [ 67 ] ), ( 3, [ 64 ] ) ]
    , bar [ ( 0, [ 65 ] ), ( 1, [ 69 ] ), ( 2, [ 67 ] ), ( 3, [ 65 ] ) ]
    , bar [ ( 0, [ 64 ] ), ( 1, [ 67 ] ), ( 2, [ 59 ] ), ( 3, [ 62 ] ) ]
    , bar [ ( 0, [ 60, 48 ] ) ]
    ]


{-| Four measures, a first ending closed by an end-repeat sign, a second ending, and four measures from a start-repeat sign.
-}
repeatWithEndings : List Bar
repeatWithEndings =
    List.concat
        [ List.take 4 (scale 10)
        , List.map (withEnding 1 >> withRepeatEnd) (List.take 1 (List.drop 4 (scale 10)))
        , List.map (withEnding 2) (List.take 1 (List.drop 5 (scale 10)))
        , List.map withRepeatStart (List.take 1 (List.drop 6 (scale 10)))
        , List.drop 7 (scale 10)
        ]


{-| Four bars in C major closing with the dominant chord and then the tonic chord.
-}
closingPhrase : List Bar
closingPhrase =
    [ chords [ ( ( 0, 4 ), [ 64, 67, 72 ], [ 48 ] ) ]
    , chords [ ( ( 0, 4 ), [ 65, 69, 72 ], [ 53 ] ) ]
    , chords [ ( ( 0, 2 ), [ 65, 71, 74 ], [ 43 ] ), ( ( 2, 2 ), [ 62, 67, 71 ], [ 43 ] ) ]
    , chords [ ( ( 0, 4 ), [ 64, 67, 72 ], [ 48 ] ) ]
    ]


contrast : List Bar
contrast =
    List.map (\pitch -> bar [ ( 0, [ pitch ] ), ( 2, [ pitch + 2 ] ) ]) [ 57, 59, 62, 55 ]


{-| Measures that each rise one step further, so that no measure repeats another.
-}
scale : Int -> List Bar
scale count =
    List.map (\position -> bar [ ( 0, [ 60 + position ] ), ( 1, [ 72 + 2 * position ] ) ]) (List.range 0 (count - 1))
