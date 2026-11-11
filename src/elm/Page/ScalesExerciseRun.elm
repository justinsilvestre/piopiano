module Page.ScalesExerciseRun exposing (Phase(..), Run)

{-| One scale or arpeggio played from memory on the scales exercise screen: its hidden score is rendered, the user gets ready, plays it with the click, and sees it scored.
-}

import Scales.Item exposing (Item)


type alias Run =
    { item : Item
    , phase : Phase
    }


type Phase
    = Rendering
    | Ready
    | Playing
    | Finished
