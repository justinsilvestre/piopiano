module Score.Measure exposing (Barline(..), Measure, TimeSignature, beatLength, isPickup, isSameTimeSignature, listDecoder, nominalLength, timeSignatureDecoder)

{-| The measures of a score as written, before repeats are expanded into performance order.
-}

import Json.Decode as Decode exposing (Decoder)
import Score.KeySignature as KeySignature exposing (KeySignature)


{-| A measure as written. `index` is its position in the score, from 0, and `number` the number printed for it;
split measures and pickups can share or skip printed numbers, so positions are what identify a measure.
`start` and `length` are in whole notes, and `length` is the actual length, so a pickup is shorter than its time signature.
`ending` is the number of the first, second, or later ending the measure lies in, if any.
-}
type alias Measure =
    { index : Int
    , number : Int
    , start : Float
    , length : Float
    , timeSignature : TimeSignature
    , keySignature : KeySignature
    , barline : Barline
    , startsRepeat : Bool
    , endsRepeat : Bool
    , ending : Maybe Int
    }


type alias TimeSignature =
    { beats : Int
    , beatType : Int
    }


{-| Whether two time signatures are the same. It gives what `==` gives, but faster, which matters when excerpts are measured many times.
-}
isSameTimeSignature : TimeSignature -> TimeSignature -> Bool
isSameTimeSignature a b =
    a.beats == b.beats && a.beatType == b.beatType


{-| How the barline closing a measure is drawn: a single line, a double bar, or the bar that ends a piece.
-}
type Barline
    = Single
    | Double
    | Final


{-| The length the time signature gives a measure, in whole notes.
-}
nominalLength : Measure -> Float
nominalLength measure =
    toFloat measure.timeSignature.beats / toFloat measure.timeSignature.beatType


{-| The length of a beat as a performer counts it, in whole notes. Compound meters such as 6/8 and 12/8 count dotted beats.
-}
beatLength : Measure -> Float
beatLength measure =
    let
        { beats, beatType } =
            measure.timeSignature
    in
    if beats > 3 && modBy 3 beats == 0 then
        3 / toFloat beatType

    else
        1 / toFloat beatType


{-| Whether a measure is shorter than its time signature says, as a pickup or one part of a split measure is.
-}
isPickup : Measure -> Bool
isPickup measure =
    measure.length < nominalLength measure - 1.0e-6


listDecoder : Decoder (List Measure)
listDecoder =
    Decode.list decoder


decoder : Decoder Measure
decoder =
    Decode.map8 Measure
        (Decode.field "index" Decode.int)
        (Decode.field "number" Decode.int)
        (Decode.field "start" Decode.float)
        (Decode.field "length" Decode.float)
        (Decode.field "timeSignature" timeSignatureDecoder)
        (Decode.field "keySignature" KeySignature.decoder)
        (Decode.field "barline" barlineDecoder)
        (Decode.field "startsRepeat" Decode.bool)
        |> Decode.map2 (|>) (Decode.field "endsRepeat" Decode.bool)
        |> Decode.map2 (|>) endingDecoder


{-| Reads the number of the ending a measure lies in, which is missing or null outside any ending.
-}
endingDecoder : Decoder (Maybe Int)
endingDecoder =
    Decode.oneOf [ Decode.field "ending" (Decode.nullable Decode.int), Decode.succeed Nothing ]


timeSignatureDecoder : Decoder TimeSignature
timeSignatureDecoder =
    Decode.map2 TimeSignature
        (Decode.field "beats" Decode.int)
        (Decode.field "beatType" Decode.int)


barlineDecoder : Decoder Barline
barlineDecoder =
    Decode.string
        |> Decode.map
            (\text ->
                case text of
                    "double" ->
                        Double

                    "final" ->
                        Final

                    _ ->
                        Single
            )
