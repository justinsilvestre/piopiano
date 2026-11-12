module Scales.ScoreRun exposing (toAttempt)

{-| Runs through a scale's or arpeggio's score, recorded as having played the item through from its score.
-}

import Progress.Attempt as Progress
import Scales.Attempt exposing (Attempt, Kind(..))
import Scales.Item as Item exposing (Item)
import Scales.Speed as Speed
import Score.Hand exposing (Hand(..), Hands(..))


{-| The attempt that records a run through the whole score of the item at the given level, played with the item's own hands.
The score of a one-hand item holds only that hand, so a run with both hands plays it with the item's own hand too.
It is `Nothing` for a run of a part of the score or with other hands.
Learn runs have no timing, and flow is not measured from the score, so it is recorded as 1.
-}
toAttempt : Int -> Item -> Progress.Attempt -> Maybe Attempt
toAttempt level item run =
    if run.sectionId == Item.id item && (run.hands == handsOf item || run.hands == Both) then
        Just
            { id = run.id
            , itemId = Item.id item
            , kind = FromScore
            , level = level
            , notes = run.accuracy
            , timing = run.timing
            , flow = 1
            , tempoBpm = round (toFloat (Speed.beatsPerMinute level item * run.tempoPercent) / 100)
            , startedAt = run.startedAt
            , durationMs = run.durationMs
            }

    else
        Nothing


handsOf : Item -> Hands
handsOf item =
    case item.hands of
        Item.OneHand RightHand ->
            RightOnly

        Item.OneHand LeftHand ->
            LeftOnly

        Item.Together _ _ ->
            Both
