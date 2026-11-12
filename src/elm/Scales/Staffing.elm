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
A staff keeps its clef while the notes fit it with at most three leger lines, and otherwise changes clef.
An octave sign is used only where neither clef would do: an 8va above a treble staff, or an 8vb below a bass staff.
-}
forMeasures : Hand -> List (List Pitch) -> List Staffing
forMeasures hand measures =
    let
        next notes chosen =
            let
                current =
                    List.head chosen |> Maybe.map .clef |> Maybe.withDefault (usualClef hand)
            in
            choose (choices current) notes :: chosen
    in
    List.foldl next [] measures |> List.reverse


usualClef : Hand -> Clef
usualClef hand =
    case hand of
        RightHand ->
            Treble

        LeftHand ->
            Bass


{-| The choices in order of preference: the current clef, the other clef, then each clef with its octave sign.
-}
choices : Clef -> List Staffing
choices current =
    let
        other =
            if current == Treble then
                Bass

            else
                Treble
    in
    List.map (\clef -> Staffing clef 0) [ current, other ] ++ List.map withOctaveSign [ current, other ]


withOctaveSign : Clef -> Staffing
withOctaveSign clef =
    case clef of
        Treble ->
            Staffing Treble 1

        Bass ->
            Staffing Bass -1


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
