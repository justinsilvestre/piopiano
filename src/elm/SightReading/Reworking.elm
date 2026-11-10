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
its ornaments and the inner notes of its chords of three or more taken away, where it has any,
and then also one hand moved by an octave, where that brings the hand off leger lines.
-}
lightened : Reworking -> List Reworking
lightened reworking =
    let
        removed =
            List.foldl removeIfNeeded reworking removals
    in
    List.filterMap identity
        [ if removed.adaptations == reworking.adaptations then
            Nothing

          else
            Just removed
        , OctaveShift.choose removed.steps
            |> Maybe.map (\( hand, octaves ) -> { adaptations = removed.adaptations ++ [ OctaveShift hand octaves ], steps = OctaveShift.steps hand octaves removed.steps })
        ]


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
