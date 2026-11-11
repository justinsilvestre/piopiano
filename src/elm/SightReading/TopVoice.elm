module SightReading.TopVoice exposing (Line, agrees, follow, fresh, steps)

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
    follow given fresh |> Tuple.first


{-| The right hand's notes that sound on from the steps followed so far: those kept in the line, and those left out of it.
-}
type Line
    = Line { kept : List Held, dropped : List Held }


{-| The line before any step.
-}
fresh : Line
fresh =
    Line { kept = [], dropped = [] }


{-| Follows the line through some more steps, giving the steps with only the line, and the line after them.
-}
follow : List Step -> Line -> ( List Step, Line )
follow given (Line line) =
    let
        progress =
            List.foldl keepTop { done = [], kept = line.kept, dropped = line.dropped } given
    in
    ( List.reverse progress.done, Line { kept = progress.kept, dropped = progress.dropped } )


{-| Whether two lines hold the same notes sounding at the given time, so that following either from there gives the same steps.
-}
agrees : Float -> Line -> Line -> Bool
agrees time (Line a) (Line b) =
    let
        reaching =
            List.filter (\( _, end ) -> end > time - tolerance) >> List.map (\( midi, end ) -> ( midi, round (end * 192) )) >> List.sort
    in
    reaching a.kept == reaching b.kept && reaching a.dropped == reaching b.dropped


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
