module Scales.Speed exposing (beatsPerMinute, notesPerSecond)

{-| The speed ABRSM recommends for an item at a level.
-}

import Scales.Item exposing (Hands(..), Item, Motion(..), Shape(..))


{-| ABRSM's recommended beats per minute for one grade, by kind of item.
A kind the grade does not ask for has no speed of its own.
-}
type alias Beats =
    { scales : Int
    , arpeggios : Int
    , apart : Maybe Int
    , inThirds : Maybe Int
    , inSixths : Maybe Int
    }


{-| How many eighth notes per second the item is played at, at the level.
-}
notesPerSecond : Int -> Item -> Float
notesPerSecond level item =
    toFloat (beatsPerMinute level item * eighthNotesPerBeat level) / 60


{-| The click's beats per minute at the level, as ABRSM gives it: quarter-note beats up to Level 4 and half-note beats from Level 5.
This is the tempo of the score's tempo mark and the one recorded with an attempt.
-}
beatsPerMinute : Int -> Item -> Int
beatsPerMinute level item =
    let
        beats =
            beatsAt level

        orScales =
            Maybe.withDefault beats.scales
    in
    case item.shape of
        ScaleInThirds ->
            orScales beats.inThirds

        ScaleInSixths ->
            orScales beats.inSixths

        Arpeggio _ _ ->
            beats.arpeggios

        DominantSeventh ->
            beats.arpeggios

        DiminishedSeventh ->
            beats.arpeggios

        _ ->
            if isApart item.hands then
                orScales beats.apart

            else
                beats.scales


eighthNotesPerBeat : Int -> Int
eighthNotesPerBeat level =
    if level <= 4 then
        2

    else
        4


{-| Tells whether the hands play in similar motion, starting on different notes, as in a scale a third or a sixth apart.
-}
isApart : Hands -> Bool
isApart hands =
    case hands of
        Together Similar starts ->
            starts.left /= starts.right

        _ ->
            False


{-| The speeds of ABRSM's page 14: in quarter-note beats up to Grade 4 and half-note beats from Grade 5.
Scales in thirds use the legato speed, and scales in sixths the staccato speed, the only one given.
-}
beatsAt : Int -> Beats
beatsAt level =
    case level of
        0 ->
            { scales = 54, arpeggios = 52, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        1 ->
            { scales = 60, arpeggios = 58, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        2 ->
            { scales = 66, arpeggios = 63, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        3 ->
            { scales = 80, arpeggios = 72, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        4 ->
            { scales = 100, arpeggios = 80, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        5 ->
            { scales = 60, arpeggios = 44, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        6 ->
            { scales = 72, arpeggios = 50, apart = Nothing, inThirds = Nothing, inSixths = Nothing }

        7 ->
            { scales = 80, arpeggios = 56, apart = Just 60, inThirds = Just 46, inSixths = Nothing }

        _ ->
            { scales = 88, arpeggios = 66, apart = Just 60, inThirds = Just 52, inSixths = Just 54 }
