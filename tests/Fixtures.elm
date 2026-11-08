module Fixtures exposing (chord, lasting, note, rest, step, tied)

{-| Small builders for steps and notes used across tests.
-}

import Score.Hand exposing (Hand)
import Score.KeySignature as KeySignature
import Score.Step exposing (Note, Step)


step : Int -> Float -> List Note -> Step
step index timestamp notes =
    { index = index, measureIndex = index // 4, measureNumber = 1 + index // 4, timestamp = timestamp, measureStart = toFloat (floor timestamp), beatLength = 0.25, bpm = 120, keySignature = KeySignature.none, notes = notes }


rest : Int -> Float -> Step
rest index timestamp =
    step index timestamp []


note : Hand -> Int -> Note
note hand midi =
    { midi = midi, hand = hand, durationWholeNotes = 0.25, tiedFromPrevious = False }


{-| A note lasting the given fraction of a whole note.
-}
lasting : Float -> Hand -> Int -> Note
lasting wholeNotes hand midi =
    { midi = midi, hand = hand, durationWholeNotes = wholeNotes, tiedFromPrevious = False }


tied : Hand -> Int -> Note
tied hand midi =
    { midi = midi, hand = hand, durationWholeNotes = 0.25, tiedFromPrevious = True }


chord : Hand -> List Int -> List Note
chord hand =
    List.map (note hand)
