module SightReading.Reworking exposing (Removals, combineRemovals, lightenings, removalsOf, stepsAfter)

{-| Changes to an excerpt's notes or rhythm, and the lighter changes that may be added to them where the music needs them.
-}

import Score.Hand exposing (Hand)
import Score.Step exposing (Note, Step, Tremolo(..))
import SightReading.Augmentation as Augmentation
import SightReading.ChordThinning as ChordThinning
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.OctaveShift as OctaveShift
import SightReading.OrnamentRemoval as OrnamentRemoval


{-| What the music has that a removal could take away: ornaments, a tremolo between two notes, which has no plain reading, and chords of three or more notes in one voice.
Removals of neighbouring stretches of music combine into those of both.
-}
type alias Removals =
    { hasOrnaments : Bool
    , hasAlternatingTremolo : Bool
    , hasThickChords : Bool
    }


removalsOf : List Step -> Removals
removalsOf steps =
    let
        notes =
            List.concatMap .notes steps
    in
    { hasOrnaments = List.any isOrnamented notes
    , hasAlternatingTremolo = List.any (\note -> note.tremolo == Just Alternating) notes
    , hasThickChords = ChordThinning.hasThickChords steps
    }


isOrnamented : Note -> Bool
isOrnamented note =
    note.ornament /= Nothing || note.tremolo /= Nothing


combineRemovals : List Removals -> Removals
combineRemovals removals =
    { hasOrnaments = List.any .hasOrnaments removals
    , hasAlternatingTremolo = List.any .hasAlternatingTremolo removals
    , hasThickChords = List.any .hasThickChords removals
    }


{-| Lighter changes to add to a reworking, fewest first, given what its music has and the octave shift that would bring a hand off leger lines, if any:
its ornaments or the inner notes of its chords of three or more taken away, where it has any, each alone and then both;
then the octave shift, alone and then with each of those removals.
A change is offered alone so that music needing only it is not changed further:
music read with one hand, for instance, may need no removal for the other hand's ornaments or chords.
-}
lightenings : Removals -> Maybe ( Hand, Int ) -> List (List Adaptation)
lightenings removals shift =
    let
        removed =
            removalSets removals
    in
    case shift of
        Just ( hand, octaves ) ->
            removed ++ List.map (\set -> set ++ [ OctaveShift hand octaves ]) ([] :: removed)

        Nothing ->
            removed


{-| The sets of removals the music has something for, each alone and then together.
Ornaments are removed only when none of them is a tremolo between two notes.
-}
removalSets : Removals -> List (List Adaptation)
removalSets removals =
    case List.filterMap identity [ ifTrue (removals.hasOrnaments && not removals.hasAlternatingTremolo) OrnamentsRemoved, ifTrue removals.hasThickChords ThinnedChords ] of
        [ first, second ] ->
            [ [ first ], [ second ], [ first, second ] ]

        needed ->
            List.map List.singleton needed


ifTrue : Bool -> a -> Maybe a
ifTrue condition value =
    if condition then
        Just value

    else
        Nothing


{-| The steps as the given adaptations leave them, or nothing when one of them cannot be made. Adaptations that do not rework single steps,
such as keeping the top voice, which follows notes from step to step, or a transposition, are left out.
-}
stepsAfter : List Adaptation -> List Step -> Maybe (List Step)
stepsAfter adaptations steps =
    List.foldl (\adaptation -> Maybe.andThen (rework adaptation)) (Just steps) adaptations


rework : Adaptation -> List Step -> Maybe (List Step)
rework adaptation steps =
    case adaptation of
        Augmented ->
            Augmentation.steps steps

        OrnamentsRemoved ->
            Just (OrnamentRemoval.steps steps)

        ThinnedChords ->
            Just (ChordThinning.steps steps)

        OctaveShift hand octaves ->
            Just (OctaveShift.steps hand octaves steps)

        _ ->
            Just steps
