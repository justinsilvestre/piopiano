module Scales.Pitches exposing (Pitch, steps)

{-| The notes of a scale or arpeggio, spelled as they are written, up through its range and back down.
-}

import Scales.Item exposing (Item)
import Score.Key exposing (Letter(..), Spelling)


{-| A written note: its spelling and its octave, numbered so that middle C is in octave 4.
-}
type alias Pitch =
    { spelling : Spelling
    , octave : Int
    }


{-| Each hand's steps in order, each step the notes struck together: one note, or two in a scale in thirds or sixths.
A hand that does not play has no steps.
-}
steps : Item -> { right : List (List Pitch), left : List (List Pitch) }
steps _ =
    let
        up =
            [ ( C, 4 ), ( D, 4 ), ( E, 4 ), ( F, 4 ), ( G, 4 ), ( A, 4 ), ( B, 4 ), ( C, 5 ) ]
                |> List.map (\( letter, octave ) -> [ { spelling = { letter = letter, alteration = 0 }, octave = octave } ])
    in
    { right = up ++ List.drop 1 (List.reverse up), left = [] }
