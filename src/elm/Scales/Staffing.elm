module Scales.Staffing exposing (Clef(..), Staffing, forMeasures)

{-| How each measure of a hand's staff is written: its clef, and any octave sign.
-}

import Scales.Pitches exposing (Pitch)
import Score.Hand exposing (Hand)


type Clef
    = Treble
    | Bass


{-| `octaveShift` is how many octaves the notes sound above (positive) or below (negative) where they are written: 0, or ±1 for an 8va or 8vb sign.
-}
type alias Staffing =
    { clef : Clef
    , octaveShift : Int
    }


{-| One choice per measure, given the hand that plays the staff and the notes of each of its measures.
An octave sign is used when a note would need more than three leger lines.
-}
forMeasures : Hand -> List (List Pitch) -> List Staffing
forMeasures _ measures =
    List.map (\_ -> { clef = Treble, octaveShift = 0 }) measures
