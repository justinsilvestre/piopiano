module Ui.Note exposing (isBlack, name)

{-| Notes as they are shown to the user, given as MIDI note numbers. Middle C is 60.
-}


{-| A note's letter name and octave, such as "C♯4".
-}
name : Int -> String
name midi =
    let
        names =
            [ "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B" ]
    in
    (List.drop (modBy 12 midi) names |> List.head |> Maybe.withDefault "?")
        ++ String.fromInt (midi // 12 - 1)


{-| Whether a note is played on a black key.
-}
isBlack : Int -> Bool
isBlack midi =
    List.member (modBy 12 midi) [ 1, 3, 6, 8, 10 ]
