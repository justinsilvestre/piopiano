module SightReading.AdaptationCode exposing (fromAdaptations, toAdaptations)

{-| A number that stands for the adaptations fitting a candidate to a level, so that the exercise index can store them compactly.
It covers what adaptation to a level produces: an optional augmentation, an optional reduction of the right hand to its top voice,
an optional transposition, and an optional choice of one hand, in that order.
-}

import Score.Hand exposing (Hand(..))
import SightReading.Exercise exposing (Adaptation(..))


{-| The ranges a transposition's semitones and target key signature fall within.
-}
semitoneRange : ( Int, Int )
semitoneRange =
    ( -6, 6 )


fifthsRange : ( Int, Int )
fifthsRange =
    ( -7, 7 )


{-| The code of the adaptations, in which the choice of hand is the remainder after division by three,
and an augmentation and the top voice add multiples of `flagUnit`, which every transposition stays below.
Other adaptations are not coded and are left out.
-}
fromAdaptations : List Adaptation -> Int
fromAdaptations adaptations =
    List.foldl addCode 0 adaptations


addCode : Adaptation -> Int -> Int
addCode adaptation code =
    case adaptation of
        Transposed { semitones, targetFifths } ->
            code + 3 * (1 + offset semitoneRange semitones * width fifthsRange + offset fifthsRange targetFifths)

        OneHand RightHand ->
            code + 1

        OneHand LeftHand ->
            code + 2

        Augmented ->
            code + flagUnit

        TopVoiceOnly ->
            code + 2 * flagUnit

        _ ->
            code


toAdaptations : Int -> List Adaptation
toAdaptations code =
    let
        flags =
            code // flagUnit

        rest =
            modBy flagUnit code
    in
    flagged 1 Augmented flags ++ flagged 2 TopVoiceOnly flags ++ transpositionOf (rest // 3) ++ handOf (modBy 3 rest)


{-| The smallest code above every code of a transposition and one hand.
-}
flagUnit : Int
flagUnit =
    3 * (1 + width semitoneRange * width fifthsRange)


flagged : Int -> Adaptation -> Int -> List Adaptation
flagged bit adaptation flags =
    if modBy 2 (flags // bit) == 1 then
        [ adaptation ]

    else
        []


transpositionOf : Int -> List Adaptation
transpositionOf transposition =
    if transposition == 0 then
        []

    else
        [ Transposed
            { semitones = Tuple.first semitoneRange + (transposition - 1) // width fifthsRange
            , targetFifths = Tuple.first fifthsRange + modBy (width fifthsRange) (transposition - 1)
            }
        ]


handOf : Int -> List Adaptation
handOf hand =
    case hand of
        1 ->
            [ OneHand RightHand ]

        2 ->
            [ OneHand LeftHand ]

        _ ->
            []


offset : ( Int, Int ) -> Int -> Int
offset ( low, _ ) value =
    value - low


width : ( Int, Int ) -> Int
width ( low, high ) =
    high - low + 1
