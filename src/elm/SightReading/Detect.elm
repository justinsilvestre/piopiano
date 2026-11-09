module SightReading.Detect exposing (NoteRef, Struck, byHand, inHandSteps, refsOf, struck, struckWhere, unique)

{-| Building blocks shared by the pattern detectors: the notes struck in an excerpt and the references to them.
-}

import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)


{-| A note of an excerpt, named by the index of its step and its MIDI number.
-}
type alias NoteRef =
    { stepIndex : Int
    , midi : Int
    }


{-| A note together with the step at which it is struck.
-}
type alias Struck =
    { step : Step
    , note : Note
    }


{-| The notes struck in an excerpt, in step order: every note except those held over by a tie.
-}
struck : List Step -> List Struck
struck =
    List.concatMap (\step -> List.filterMap (struckAt step) step.notes)


struckAt : Step -> Note -> Maybe Struck
struckAt step note =
    if note.tiedFromPrevious then
        Nothing

    else
        Just { step = step, note = note }


{-| The struck notes for which the test holds.
-}
struckWhere : (Struck -> Bool) -> List Step -> List NoteRef
struckWhere isCovered steps =
    struck steps
        |> List.filter isCovered
        |> refsOf


refsOf : List Struck -> List NoteRef
refsOf =
    List.map (\each -> { stepIndex = each.step.index, midi = each.note.midi })


{-| The steps at which a hand strikes notes, each with the notes it strikes there.
-}
inHandSteps : Hand -> List Step -> List ( Step, List Note )
inHandSteps hand =
    List.filterMap
        (\step ->
            case List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes of
                [] ->
                    Nothing

                notes ->
                    Just ( step, notes )
        )


{-| Applies a detector to each hand separately and joins the results in step order.
-}
byHand : (Hand -> List Step -> List NoteRef) -> List Step -> List NoteRef
byHand detect steps =
    (detect RightHand steps ++ detect LeftHand steps)
        |> unique


{-| Removes repeated references and puts them in step order.
-}
unique : List NoteRef -> List NoteRef
unique =
    List.sortBy (\ref -> ( ref.stepIndex, ref.midi )) >> dropRepeats


{-| Removes each reference equal to the one before it.
-}
dropRepeats : List NoteRef -> List NoteRef
dropRepeats refs =
    List.foldr
        (\item kept ->
            case kept of
                next :: _ ->
                    if item.stepIndex == next.stepIndex && item.midi == next.midi then
                        kept

                    else
                        item :: kept

                [] ->
                    [ item ]
        )
        []
        refs
