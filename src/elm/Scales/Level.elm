module Scales.Level exposing (all, description, highest, name)

{-| The nine scales levels, 0 (Initial) to 8, which follow the ABRSM grades' scale and arpeggio requirements.
-}


highest : Int
highest =
    8


{-| Every level, from Initial up.
-}
all : List Int
all =
    List.range 0 highest


{-| The level's name: "Initial" for 0, then "Level 1" to "Level 8".
-}
name : Int -> String
name level =
    if level == 0 then
        "Initial"

    else
        "Level " ++ String.fromInt level


{-| A one-line description of what the level asks for, shown when the user chooses a level.
-}
description : Int -> String
description level =
    case level of
        0 ->
            "C major and D minor with one hand at a time, and a short scale in contrary motion."

        1 ->
            "Two-octave scales in four new keys, and a first scale with hands together."

        2 ->
            "Four more keys, scales with hands together in two octaves, and a first chromatic scale."

        3 ->
            "Harmonic minor scales, arpeggios with hands together, and a chromatic scale in contrary motion."

        4 ->
            "Keys with up to six sharps or four flats, and a chromatic scale with hands together."

        5 ->
            "Scales and arpeggios with hands together in every key, and a first diminished seventh."

        6 ->
            "Four octaves with hands together, melodic minor scales, and dominant and diminished sevenths."

        7 ->
            "Scales a third apart, a scale in thirds, and arpeggios in first inversion."

        _ ->
            "Scales a sixth apart, scales in sixths, whole-tone scales, and arpeggios in second inversion."
