module Scales.Standing exposing (Standing(..), checkVerdict, isCheckUnlocked, nextToIntroduce, standing)

{-| How well the user plays each scale and arpeggio from memory, worked out from recorded attempts by the same rule as sight-reading's standing, counting only the notes score.
Only the best attempt of each item on each local calendar day counts, so a day counts once however often the item was played.
Attempts played again after the score was shown and runs from the score do not count. Items are named by their ids.
-}

import Calendar exposing (dayKey)
import Dict
import Scales.Attempt exposing (Attempt, Kind(..))
import Scales.Item as Item exposing (Item)
import Time


playedWellShare : Float
playedWellShare =
    0.9


recentWindow : Int
recentWindow =
    5


goodAttemptsNeeded : Int
goodAttemptsNeeded =
    3


mostWorkedOnAtOnce : Int
mostWorkedOnAtOnce =
    2


checkPassMark : Float
checkPassMark =
    0.85


type Standing
    = ComingUp
    | BeingWorkedOn
    | PlayedWell


{-| An item is coming up until it has been played from memory.
It is played well when on at least three of the last five days it was played, including the latest one, its best attempt got 90% of its notes right.
Otherwise it is being worked on.
-}
standing : Time.Zone -> String -> List Attempt -> Standing
standing zone itemId attempts =
    case List.take recentWindow (bestNotesByDay zone (countedAttempts itemId attempts)) of
        [] ->
            ComingUp

        recentNotes ->
            if isPlayedWell recentNotes then
                PlayedWell

            else
                BeingWorkedOn


{-| The first of the level's items, in order, that is still coming up, if fewer than two items are being worked on.
-}
nextToIntroduce : Time.Zone -> List Item -> List Attempt -> Maybe Item
nextToIntroduce zone items attempts =
    if List.length (withStanding zone BeingWorkedOn items attempts) < mostWorkedOnAtOnce then
        List.head (withStanding zone ComingUp items attempts)

    else
        Nothing


{-| Whether every item of the level is played well.
-}
isCheckUnlocked : Time.Zone -> List Item -> List Attempt -> Bool
isCheckUnlocked zone items attempts =
    not (List.isEmpty items) && List.length (withStanding zone PlayedWell items attempts) == List.length items


{-| Whether a level check's attempts pass, and the sorted ids of the items that fell short.
It passes at 85% notes and 85% timing on average.
Attempts without a timing score are left out of the average timing.
An item falls short when the average notes score of its own attempts is below 85%.
-}
checkVerdict : List Attempt -> { passed : Bool, fellShort : List String }
checkVerdict attempts =
    { passed =
        not (List.isEmpty attempts)
            && (mean (List.map .notes attempts) >= checkPassMark)
            && (mean (List.filterMap .timing attempts) >= checkPassMark)
    , fellShort =
        attempts
            |> List.map .itemId
            |> unique
            |> List.filter (\itemId -> mean (notesOf itemId attempts) < checkPassMark)
            |> List.sort
    }


withStanding : Time.Zone -> Standing -> List Item -> List Attempt -> List Item
withStanding zone wanted items attempts =
    List.filter (\item -> standing zone (Item.id item) attempts == wanted) items


{-| The attempts of the item that count.
This is the one place that decides which kinds of attempt count.
-}
countedAttempts : String -> List Attempt -> List Attempt
countedAttempts itemId attempts =
    List.filter (\attempt -> attempt.itemId == itemId && isCounted attempt) attempts


isCounted : Attempt -> Bool
isCounted attempt =
    case attempt.kind of
        Daily ->
            True

        LevelCheck ->
            True

        Practice ->
            True

        Again ->
            False

        FromScore ->
            False


{-| The best notes score of each local day with attempts, most recent day first.
-}
bestNotesByDay : Time.Zone -> List Attempt -> List Float
bestNotesByDay zone attempts =
    attempts
        |> List.foldl (\attempt -> Dict.update (dayKey zone attempt.startedAt) (Just << max attempt.notes << Maybe.withDefault 0)) Dict.empty
        |> Dict.values
        |> List.reverse


{-| Takes the notes scores of the recent days, most recent first.
-}
isPlayedWell : List Float -> Bool
isPlayedWell recentNotes =
    List.all (\notes -> notes >= playedWellShare) (List.take 1 recentNotes)
        && (List.length (List.filter (\notes -> notes >= playedWellShare) recentNotes) >= goodAttemptsNeeded)


notesOf : String -> List Attempt -> List Float
notesOf itemId attempts =
    attempts |> List.filter (\attempt -> attempt.itemId == itemId) |> List.map .notes


mean : List Float -> Float
mean values =
    List.sum values / toFloat (max 1 (List.length values))


unique : List String -> List String
unique values =
    List.foldr
        (\value kept ->
            if List.member value kept then
                kept

            else
                value :: kept
        )
        []
        values
