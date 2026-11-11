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
description _ =
    ""
