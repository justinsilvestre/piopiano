module SightReading.TopVoice exposing (steps)

{-| The right hand's top line: the highest note at each moment, without the chord notes and second voices beneath it.
-}

import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)


{-| The steps with only the right hand's top line. At each step the highest note the right hand strikes is kept,
unless a note kept earlier still sounds at or above it. A tied continuation is kept when the note it continues was,
and counts as struck when that note is not among the steps, as at the start of an excerpt.
A rest of the right hand is kept only where none of its kept notes sounds.
-}
steps : List Step -> List Step
steps given =
    List.foldl keepTop { done = [], kept = [], dropped = [] } given |> .done |> List.reverse


{-| A note of the right hand, as its MIDI number and the time it stops sounding.
-}
type alias Held =
    ( Int, Float )


type alias Progress =
    { done : List Step
    , kept : List Held
    , dropped : List Held
    }


keepTop : Step -> Progress -> Progress
keepTop step progress =
    let
        reaching =
            List.filter (\( _, end ) -> end > step.timestamp - tolerance)

        isAmong held note =
            List.any (\( midi, _ ) -> midi == note.midi) held

        ( right, left ) =
            List.partition (.hand >> (==) RightHand) step.notes

        continued =
            List.filter (\each -> each.tiedFromPrevious && isAmong (reaching progress.kept) each) right

        sounding =
            List.filter (\( _, end ) -> end > step.timestamp + tolerance) progress.kept ++ List.map (heldOf step) continued

        top =
            right
                |> List.filter (\each -> not each.tiedFromPrevious || not (isAmong (reaching progress.kept ++ reaching progress.dropped) each))
                |> List.sortBy (.midi >> negate)
                |> List.take 1
                |> List.filter (\each -> List.all (\( midi, _ ) -> midi < each.midi) sounding)

        kept =
            continued ++ top

        rests =
            List.filter (\each -> each.hand /= RightHand || List.isEmpty (sounding ++ List.map (heldOf step) top)) step.rests
    in
    { done = { step | notes = kept ++ left, rests = rests } :: progress.done
    , kept = List.map (heldOf step) top ++ sounding
    , dropped = List.map (heldOf step) (List.filter (\each -> not (List.any (isSameNote each) kept)) right) ++ reaching progress.dropped
    }


{-| Whether two notes are equal. It gives what `==` gives, but compares the pitches first, which is faster when they differ.
-}
isSameNote : Note -> Note -> Bool
isSameNote a b =
    a.midi == b.midi && a == b


heldOf : Step -> Note -> Held
heldOf step note =
    ( note.midi, step.timestamp + note.durationWholeNotes )


tolerance : Float
tolerance =
    1.0e-6
