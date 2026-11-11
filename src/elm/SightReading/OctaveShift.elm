module SightReading.OctaveShift exposing (HandPlacement, Placement, choose, combine, placementOf, steps)

{-| An octave shift of one hand: every note of the hand moved up or down by an octave, to bring it off leger lines.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Step)
import SightReading.Detect as Detect
import SightReading.DetectPitch as DetectPitch
import SightReading.Level as Level


{-| Where each hand's notes lie on the staves, as choosing a move needs to know. Placements of neighbouring stretches of music combine into the placement of both.
-}
type alias Placement =
    { right : HandPlacement
    , left : HandPlacement
    }


{-| `range` covers the hand's notes. `isMovable` tells that its staff stays in its usual clef and that no octave sign moves its notes.
`legerLines` are the most leger lines of its struck notes, and `legerLinesDown` and `legerLinesUp` the same once the hand is moved down or up an octave.
-}
type alias HandPlacement =
    { range : Maybe ( Int, Int )
    , isMovable : Bool
    , legerLines : Int
    , legerLinesDown : Int
    , legerLinesUp : Int
    }


placementOf : List Step -> Placement
placementOf given =
    { right = handPlacementOf RightHand given, left = handPlacementOf LeftHand given }


handPlacementOf : Hand -> List Step -> HandPlacement
handPlacementOf hand given =
    let
        midis =
            List.concatMap (.notes >> List.filter (.hand >> (==) hand) >> List.map .midi) given

        struck =
            Detect.struck given |> List.filter (.note >> .hand >> (==) hand)

        mostMoved octaves =
            List.foldl (DetectPitch.legerLinesMoved octaves >> max) 0 struck
    in
    { range = Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)
    , isMovable = List.all (isUsualAndUnshifted hand) given
    , legerLines = mostMoved 0
    , legerLinesDown = mostMoved -1
    , legerLinesUp = mostMoved 1
    }


{-| The placement of the music that the given placements cover together.
-}
combine : List Placement -> Placement
combine placements =
    { right = List.foldl (.right >> combineHand) unplaced placements
    , left = List.foldl (.left >> combineHand) unplaced placements
    }


unplaced : HandPlacement
unplaced =
    { range = Nothing, isMovable = True, legerLines = 0, legerLinesDown = 0, legerLinesUp = 0 }


combineHand : HandPlacement -> HandPlacement -> HandPlacement
combineHand next total =
    { range = combineRanges next.range total.range
    , isMovable = next.isMovable && total.isMovable
    , legerLines = max next.legerLines total.legerLines
    , legerLinesDown = max next.legerLinesDown total.legerLinesDown
    , legerLinesUp = max next.legerLinesUp total.legerLinesUp
    }


combineRanges : Maybe ( Int, Int ) -> Maybe ( Int, Int ) -> Maybe ( Int, Int )
combineRanges a b =
    case ( a, b ) of
        ( Just ( lowA, highA ), Just ( lowB, highB ) ) ->
            Just ( min lowA lowB, max highA highB )

        ( Nothing, _ ) ->
            b

        ( _, Nothing ) ->
            a


{-| The hand to move and the octaves to move it by, up when positive, when moving one hand by an octave brings it within the leger lines of one of the first levels that it is now beyond.
The hand must be written in its usual clef and under no octave sign, and once moved it must still keep wholly above or below the other hand.
Of the moves that qualify, the one leaving the fewest leger lines is chosen, the right hand first.
-}
choose : Placement -> Maybe ( Hand, Int )
choose placement =
    List.concatMap (movesFor placement) [ RightHand, LeftHand ]
        |> List.Extra.minimumBy Tuple.second
        |> Maybe.map Tuple.first


{-| The qualifying moves of a hand, down and then up, each with the leger lines it leaves.
-}
movesFor : Placement -> Hand -> List ( ( Hand, Int ), Int )
movesFor placement hand =
    let
        own =
            handOf hand placement
    in
    if own.range /= Nothing && own.isMovable && isBeyondSomeLevel own.legerLines then
        [ ( -1, own.legerLinesDown ), ( 1, own.legerLinesUp ) ]
            |> List.filter (\( octaves, after ) -> helps own.legerLines after && keepsApart (moved hand octaves placement))
            |> List.map (\( octaves, after ) -> ( ( hand, octaves ), after ))

    else
        []


handOf : Hand -> Placement -> HandPlacement
handOf hand placement =
    case hand of
        RightHand ->
            placement.right

        LeftHand ->
            placement.left


{-| The placement once a hand's range is moved by the given octaves; only the ranges are kept up to date.
-}
moved : Hand -> Int -> Placement -> Placement
moved hand octaves placement =
    let
        shift own =
            { own | range = Maybe.map (\( low, high ) -> ( low + 12 * octaves, high + 12 * octaves )) own.range }
    in
    case hand of
        RightHand ->
            { placement | right = shift placement.right }

        LeftHand ->
            { placement | left = shift placement.left }


{-| Whether a hand's leger lines are beyond the limit of one of the first levels, so that a move could help.
-}
isBeyondSomeLevel : Int -> Bool
isBeyondSomeLevel before =
    List.any (\level -> before > (Level.bounds level).maxLegerLines) firstLevels


{-| The steps with one hand's notes moved by the given number of octaves.
-}
steps : Hand -> Int -> List Step -> List Step
steps hand octaves =
    List.map
        (\step ->
            { step
                | notes =
                    List.map
                        (\note ->
                            if note.hand == hand then
                                { note | midi = note.midi + 12 * octaves }

                            else
                                note
                        )
                        step.notes
            }
        )


{-| The levels whose leger-line limits an octave shift may bring a hand within.
-}
firstLevels : List Int
firstLevels =
    [ 1, 2, 3 ]


helps : Int -> Int -> Bool
helps before after =
    List.any (\level -> before > (Level.bounds level).maxLegerLines && after <= (Level.bounds level).maxLegerLines) firstLevels


isUsualAndUnshifted : Hand -> Step -> Bool
isUsualAndUnshifted hand step =
    let
        clef =
            case hand of
                RightHand ->
                    step.clefs.upper

                LeftHand ->
                    step.clefs.lower
    in
    (clef == usualClef hand) && List.all (\note -> note.hand /= hand || note.octaveShift == 0) step.notes


usualClef : Hand -> Clef
usualClef hand =
    case hand of
        RightHand ->
            Treble

        LeftHand ->
            Bass


{-| Whether every note of the right hand is above every note of the left hand, or only one hand plays.
-}
keepsApart : Placement -> Bool
keepsApart placement =
    case ( placement.right.range, placement.left.range ) of
        ( Just ( rightLow, _ ), Just ( _, leftHigh ) ) ->
            rightLow > leftHigh

        _ ->
            True
