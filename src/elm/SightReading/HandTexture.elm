module SightReading.HandTexture exposing (busiestHalfNote, isOffBeat, movesWhileHolding, offBeatAlone, shortestOf, shortestValue)

{-| Measures how busy and how independent the hands are in an excerpt:
the busiest stretch, which an average over the excerpt hides, the quickest note value, and whether the hands take turns or one hand plays two voices.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note, Step)


{-| The most times the given hands strike within any stretch of a half note's length, so that a burst of quick notes counts the same in every meter.
Each hand that strikes at a step counts once there, however many notes it strikes. The steps are in time order.
-}
busiestHalfNote : List Hand -> List Step -> Int
busiestHalfNote hands steps =
    let
        times =
            List.concatMap (\step -> List.repeat (List.length (List.filter (strikesAt step) hands)) step.timestamp) steps
    in
    mostWithin halfNote times times 0 0


halfNote : Float
halfNote =
    0.5


{-| Slides a window of the given length from each time in turn, counting the times that fall within it.
`ahead` holds the times not yet within the window, and `within` how many of the others are.
-}
mostWithin : Float -> List Float -> List Float -> Int -> Int -> Int
mostWithin length starts ahead within most =
    case starts of
        [] ->
            most

        start :: rest ->
            let
                entering =
                    List.Extra.takeWhile (\time -> time < start + length - tolerance) ahead |> List.length

                count =
                    within + entering
            in
            mostWithin length rest (List.drop entering ahead) (count - 1) (max most count)


{-| The shortest written value of the notes a hand strikes, in whole notes, ignoring dots and tuplets, or a whole note when it strikes none.
A note with a tremolo is left out, since it is played as many quicker notes and counts as an ornament.
-}
shortestValue : Hand -> List Step -> Float
shortestValue hand steps =
    shortestOf (List.concatMap (struckBy hand) steps)
        |> Maybe.withDefault 1


{-| The shortest written value of some notes, as `shortestValue` finds it, or nothing when no note counts.
-}
shortestOf : List Note -> Maybe Float
shortestOf notes =
    List.filter (\note -> note.tremolo == Nothing) notes
        |> List.map valueOf
        |> List.minimum


valueOf : Note -> Float
valueOf note =
    case note.value of
        Whole ->
            1

        Half ->
            0.5

        Quarter ->
            0.25

        Eighth ->
            0.125

        Sixteenth ->
            0.0625

        ThirtySecond ->
            0.03125

        OtherValue ->
            note.durationWholeNotes


{-| The share of a hand's strikes that fall off the beat while the other hand sounds nothing, from 0 to 1.
When most of them do, the hands take turns rather than play together.
-}
offBeatAlone : Hand -> List Step -> Float
offBeatAlone hand steps =
    let
        tally =
            List.foldl (tallyAlone hand) { alone = 0, strikes = 0, otherUntil = -1 } steps
    in
    if tally.strikes == 0 then
        0

    else
        toFloat tally.alone / toFloat tally.strikes


type alias AloneTally =
    { alone : Int
    , strikes : Int
    , otherUntil : Float
    }


tallyAlone : Hand -> Step -> AloneTally -> AloneTally
tallyAlone hand step tally =
    let
        otherNotes =
            notesOf (otherHand hand) step

        isOtherSilent =
            List.isEmpty otherNotes && tally.otherUntil <= step.timestamp + tolerance

        strikes =
            boolToInt (strikesAt step hand)
    in
    { alone = tally.alone + strikes * boolToInt (isOtherSilent && isOffBeat step)
    , strikes = tally.strikes + strikes
    , otherUntil = max tally.otherUntil (endOf step otherNotes)
    }


{-| Whether a step falls between the beats of its measure.
-}
isOffBeat : Step -> Bool
isOffBeat step =
    let
        beats =
            (step.timestamp - step.measureStart) / max tolerance step.beatLength
    in
    abs (beats - toFloat (round beats)) > 1.0e-3


{-| How many times a hand strikes while it still holds a note struck earlier, as when one hand plays a held note under moving ones.
Notes struck together, as a chord, do not count.
-}
movesWhileHolding : Hand -> List Step -> Int
movesWhileHolding hand steps =
    List.foldl (tallyHolding hand) ( 0, -1 ) steps |> Tuple.first


tallyHolding : Hand -> Step -> ( Int, Float ) -> ( Int, Float )
tallyHolding hand step ( moves, heldUntil ) =
    let
        notes =
            notesOf hand step

        isHolding =
            heldUntil > step.timestamp + tolerance || List.any .tiedFromPrevious notes
    in
    ( moves + boolToInt (strikesAt step hand && isHolding), max heldUntil (endOf step notes) )


{-| When the latest of the notes ends, or before the step when there are none.
-}
endOf : Step -> List Note -> Float
endOf step notes =
    List.map (\note -> step.timestamp + note.durationWholeNotes) notes
        |> List.maximum
        |> Maybe.withDefault -1


strikesAt : Step -> Hand -> Bool
strikesAt step hand =
    not (List.isEmpty (struckBy hand step))


struckBy : Hand -> Step -> List Note
struckBy hand step =
    List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes


notesOf : Hand -> Step -> List Note
notesOf hand step =
    List.filter (\note -> note.hand == hand) step.notes


otherHand : Hand -> Hand
otherHand hand =
    case hand of
        RightHand ->
            LeftHand

        LeftHand ->
            RightHand


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0


tolerance : Float
tolerance =
    1.0e-6
