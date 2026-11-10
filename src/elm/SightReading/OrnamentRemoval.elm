module SightReading.OrnamentRemoval exposing (canRemove, steps)

{-| Ornament removal: trills, mordents, turns, tremolos on one note, and grace notes taken away, so that only the main notes remain.
-}

import Score.Step exposing (Note, Step, Tremolo(..))


{-| Whether the music has ornaments to take away and none that cannot be: a tremolo between two notes is written as two notes of the wrong length, so it has no plain reading.
-}
canRemove : List Step -> Bool
canRemove given =
    let
        notes =
            List.concatMap .notes given
    in
    List.any isOrnamented notes && not (List.any (\note -> note.tremolo == Just Alternating) notes)


{-| The steps with every ornament taken away.
-}
steps : List Step -> List Step
steps =
    List.map (\step -> { step | notes = List.map plain step.notes })


isOrnamented : Note -> Bool
isOrnamented note =
    note.ornament /= Nothing || note.tremolo /= Nothing


plain : Note -> Note
plain note =
    { note | ornament = Nothing, tremolo = Nothing }
