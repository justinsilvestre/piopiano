module Scales.Staffing exposing (Clef(..), Staffing, forMeasures)

{-| How each measure of a hand's staff is written: its clef, and any octave sign.
-}

import Scales.Pitch as Pitch
import Scales.Pitches exposing (Pitch)
import Score.Hand exposing (Hand(..))


type Clef
    = Treble
    | Bass


{-| `octaveShift` is how many octaves the notes sound above (positive) or below (negative) where they are written: 0, or ±1 for an 8va or 8vb sign.
-}
type alias Staffing =
    { clef : Clef
    , octaveShift : Int
    }


{-| The most leger lines a note may need before an octave sign or a clef change is used.
-}
mostLegerLines : Int
mostLegerLines =
    3


{-| One choice per measure, given the hand that plays the staff and the notes of each of its measures.
A staff keeps its clef while the notes fit it without an octave sign. Otherwise an octave sign is used when a note would need more than three leger lines,
and a change of clef only when an octave sign would not do.
-}
forMeasures : Hand -> List (List Pitch) -> List Staffing
forMeasures hand measures =
    let
        next notes chosen =
            let
                current =
                    List.head chosen |> Maybe.map .clef |> Maybe.withDefault (usualClef hand)
            in
            choose ({ clef = current, octaveShift = 0 } :: choices hand) notes :: chosen
    in
    List.foldl next [] measures |> List.reverse


usualClef : Hand -> Clef
usualClef hand =
    case hand of
        RightHand ->
            Treble

        LeftHand ->
            Bass


{-| The choices in order of preference: the hand's usual clef, then with an octave sign, then the other clef.
-}
choices : Hand -> List Staffing
choices hand =
    let
        usual =
            usualClef hand

        other =
            if usual == Treble then
                Bass

            else
                Treble
    in
    List.concatMap (\clef -> List.map (Staffing clef) [ 0, 1, -1 ]) [ usual, other ]


{-| The first choice under which every note fits, or else the one that needs the fewest leger lines.
-}
choose : List Staffing -> List Pitch -> Staffing
choose options notes =
    let
        need staffing =
            List.map (legerLines staffing) notes |> List.maximum |> Maybe.withDefault 0

        fallback =
            List.sortBy need options |> List.head |> Maybe.withDefault { clef = Treble, octaveShift = 0 }
    in
    List.filter (\staffing -> need staffing <= mostLegerLines) options
        |> List.head
        |> Maybe.withDefault fallback


{-| How many leger lines a note needs above or below the staff.
-}
legerLines : Staffing -> Pitch -> Int
legerLines staffing pitch =
    let
        position =
            Pitch.staffPosition pitch - 7 * staffing.octaveShift

        ( bottomLine, topLine ) =
            case staffing.clef of
                Treble ->
                    -- E4 and F5
                    ( 30, 38 )

                Bass ->
                    -- G2 and A3
                    ( 18, 26 )
    in
    max (position - topLine) (bottomLine - position) // 2 |> max 0
