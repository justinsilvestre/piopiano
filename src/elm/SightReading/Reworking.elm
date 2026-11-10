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


{-| Lighter changes added to a reworking where its music needs them, fewest first:
its ornaments or the inner notes of its chords of three or more taken away, where it has any, each alone and then both;
then one hand moved by an octave, where that brings the hand off leger lines, alone and then with each of those removals.
A change is offered alone so that music needing only it is not changed further:
music read with one hand, for instance, may need no removal for the other hand's ornaments or chords.
-}
lightened : Reworking -> List Reworking
lightened reworking =
    let
        removed =
            List.map (List.foldl remove reworking) (removalSets reworking.steps)
    in
    removed ++ List.filterMap shifted (reworking :: removed)


{-| The sets of removals the music has something for, each alone and then together.
-}
removalSets : List Step -> List (List Removal)
removalSets steps =
    case List.filter (\( _, isNeeded, _ ) -> isNeeded steps) removals of
        [ first, second ] ->
            [ [ first ], [ second ], [ first, second ] ]

        needed ->
            List.map List.singleton needed


{-| The reworking with one hand moved by an octave, where that brings the hand off leger lines.
-}
shifted : Reworking -> Maybe Reworking
shifted reworking =
    OctaveShift.choose reworking.steps
        |> Maybe.map (\( hand, octaves ) -> { adaptations = reworking.adaptations ++ [ OctaveShift hand octaves ], steps = OctaveShift.steps hand octaves reworking.steps })


type alias Removal =
    ( Adaptation, List Step -> Bool, List Step -> List Step )


removals : List Removal
removals =
    [ ( OrnamentsRemoved, OrnamentRemoval.canRemove, OrnamentRemoval.steps )
    , ( ThinnedChords, ChordThinning.hasThickChords, ChordThinning.steps )
    ]


remove : Removal -> Reworking -> Reworking
remove ( adaptation, _, removeFrom ) reworking =
    { adaptations = reworking.adaptations ++ [ adaptation ], steps = removeFrom reworking.steps }
