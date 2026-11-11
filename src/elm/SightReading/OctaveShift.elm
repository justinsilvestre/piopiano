module SightReading.OctaveShift exposing (choose, steps)

{-| An octave shift of one hand: every note of the hand moved up or down by an octave, to bring it off leger lines.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Step)
import SightReading.DetectPitch as DetectPitch
import SightReading.Level as Level
import SightReading.Segment as Segment


{-| The hand to move and the octaves to move it by, up when positive, when moving one hand by an octave brings it within the leger lines of one of the first levels that it is now beyond.
The hand must be written in its usual clef and under no octave sign, and once moved it must still keep wholly above or below the other hand.
Of the moves that qualify, the one leaving the fewest leger lines is chosen, the right hand first.
-}
choose : List Step -> Maybe ( Hand, Int )
choose given =
    List.concatMap (movesFor given) [ RightHand, LeftHand ]
        |> List.Extra.minimumBy Tuple.second
        |> Maybe.map Tuple.first


{-| The qualifying moves of a hand, down and then up, each with the leger lines it leaves.
-}
movesFor : List Step -> Hand -> List ( ( Hand, Int ), Int )
movesFor given hand =
    if canMove hand given then
        let
            before =
                legerLinesOf hand given
        in
        if isBeyondSomeLevel before then
            List.filterMap (\octaves -> legerLinesAfter given hand octaves before |> Maybe.map (Tuple.pair ( hand, octaves ))) [ -1, 1 ]

        else
            []

    else
        []


{-| The leger lines the hand is left with once moved, when that brings it within some level's limit and it still keeps apart from the other hand.
-}
legerLinesAfter : List Step -> Hand -> Int -> Int -> Maybe Int
legerLinesAfter given hand octaves before =
    let
        moved =
            steps hand octaves given

        after =
            legerLinesOf hand moved
    in
    if helps before after && keepsApart moved then
        Just after

    else
        Nothing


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


canMove : Hand -> List Step -> Bool
canMove hand given =
    Segment.rangeOf hand given /= Nothing && List.all (isUsualAndUnshifted hand) given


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


legerLinesOf : Hand -> List Step -> Int
legerLinesOf hand given =
    DetectPitch.mostLegerLines (List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes }) given)


{-| Whether every note of the right hand is above every note of the left hand, or only one hand plays.
-}
keepsApart : List Step -> Bool
keepsApart given =
    case ( Segment.rangeOf RightHand given, Segment.rangeOf LeftHand given ) of
        ( Just ( rightLow, _ ), Just ( _, leftHigh ) ) ->
            rightLow > leftHigh

        _ ->
            True
