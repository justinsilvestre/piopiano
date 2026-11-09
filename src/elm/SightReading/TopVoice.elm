module SightReading.TopVoice exposing (steps)

{-| The right hand's top line: the highest note at each moment, without the chord notes and second voices beneath it.
-}

import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)


{-| The steps with only the right hand's top line. At each step the highest note the right hand strikes is kept,
unless a note kept earlier still sounds at or above it. A tied continuation is kept when the note it continues was.
A rest of the right hand is kept only where none of its kept notes sounds.
-}
steps : List Step -> List Step
steps given =
    List.foldl keepTop ( [], [] ) given |> Tuple.first |> List.reverse


{-| A kept note, as its MIDI number and the time it stops sounding.
-}
type alias Kept =
    ( Int, Float )


keepTop : Step -> ( List Step, List Kept ) -> ( List Step, List Kept )
keepTop step ( done, kept ) =
    let
        sounding =
            List.filter (\( _, end ) -> end > step.timestamp + tolerance) kept

        ( right, left ) =
            List.partition (.hand >> (==) RightHand) step.notes

        continued =
            List.filter (\each -> each.tiedFromPrevious && List.any (\( midi, _ ) -> midi == each.midi) sounding) right

        top =
            right
                |> List.filter (not << .tiedFromPrevious)
                |> List.sortBy (.midi >> negate)
                |> List.take 1
                |> List.filter (\each -> List.all (\( midi, _ ) -> midi < each.midi) sounding)

        nowSounding =
            List.map (keptOf step) top ++ sounding

        rests =
            List.filter (\each -> each.hand /= RightHand || (List.isEmpty nowSounding && List.isEmpty continued)) step.rests
    in
    ( { step | notes = continued ++ top ++ left, rests = rests } :: done, nowSounding )


keptOf : Step -> Note -> Kept
keptOf step note =
    ( note.midi, step.timestamp + note.durationWholeNotes )


tolerance : Float
tolerance =
    1.0e-6
