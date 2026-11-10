module SightReading.Reworking exposing (Reworking, lightened)

{-| A change to an excerpt's notes or rhythm: the adaptations that make it, and the steps they leave.
-}

import Score.Step exposing (Step)
import SightReading.ChordThinning as ChordThinning
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.OctaveShift as OctaveShift
import SightReading.OrnamentRemoval as OrnamentRemoval


type alias Reworking =
    { adaptations : List Adaptation
    , steps : List Step
    }


{-| Lighter changes added to a reworking where its music needs them, lightest first:
its ornaments and the inner notes of its chords of three or more taken away, where it has any;
one hand moved by an octave, where that brings the hand off leger lines;
and, where the music needs both, the removals and the octave shift together.
The octave shift alone serves music read with one hand, whose other hand had the ornaments or chords.
-}
lightened : Reworking -> List Reworking
lightened reworking =
    let
        removed =
            List.foldl removeIfNeeded reworking removals
    in
    if removed.adaptations == reworking.adaptations then
        List.filterMap identity [ shifted reworking ]

    else
        removed :: List.filterMap identity [ shifted reworking, shifted removed ]


{-| The reworking with one hand moved by an octave, where that brings the hand off leger lines.
-}
shifted : Reworking -> Maybe Reworking
shifted reworking =
    OctaveShift.choose reworking.steps
        |> Maybe.map (\( hand, octaves ) -> { adaptations = reworking.adaptations ++ [ OctaveShift hand octaves ], steps = OctaveShift.steps hand octaves reworking.steps })


removals : List ( Adaptation, List Step -> Bool, List Step -> List Step )
removals =
    [ ( OrnamentsRemoved, OrnamentRemoval.canRemove, OrnamentRemoval.steps )
    , ( ThinnedChords, ChordThinning.hasThickChords, ChordThinning.steps )
    ]


removeIfNeeded : ( Adaptation, List Step -> Bool, List Step -> List Step ) -> Reworking -> Reworking
removeIfNeeded ( adaptation, isNeeded, remove ) reworking =
    if isNeeded reworking.steps then
        { adaptations = reworking.adaptations ++ [ adaptation ], steps = remove reworking.steps }

    else
        reworking
