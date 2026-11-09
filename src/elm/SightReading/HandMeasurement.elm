module SightReading.HandMeasurement exposing (decoder, encode, measure)

{-| Measures one hand's part of a candidate excerpt, so that a level can check each hand that plays, and the hand alone when the other is left out.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Note, Step)
import SightReading.DetectPitch as DetectPitch
import SightReading.Level exposing (HandFit)
import SightReading.Segment as Segment exposing (Segment)


{-| The measurements of a hand's part in the steps of a segment, or nothing when the hand does not play.
The notes per measure are the segment's share for the hand, by the notes it strikes.
-}
measure : Segment -> Hand -> List Step -> Maybe HandFit
measure segment hand steps =
    rangeOf hand segment
        |> Maybe.map (\( low, high ) -> measureWithin (high - low) segment hand steps)


measureWithin : Int -> Segment -> Hand -> List Step -> HandFit
measureWithin span segment hand steps =
    let
        own =
            List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes }) steps
    in
    { span = span
    , longestLeap = Segment.longestLeapOf hand steps
    , notesPerMeasure = segment.notesPerMeasure * toFloat (List.length (List.concatMap struck own)) / toFloat (max 1 (List.length (List.concatMap struck steps)))
    , legerLines = DetectPitch.mostLegerLines own
    , isInUsualClef = List.all (isInUsualClef hand) steps
    , distinctPitches = List.concatMap struck own |> List.map .midi |> List.Extra.unique |> List.length
    , repeatedMeasures = repeatedMeasures own
    }


rangeOf : Hand -> Segment -> Maybe ( Int, Int )
rangeOf hand segment =
    case hand of
        RightHand ->
            segment.rightRange

        LeftHand ->
            segment.leftRange


isInUsualClef : Hand -> Step -> Bool
isInUsualClef hand step =
    case hand of
        RightHand ->
            step.clefs.upper == Treble

        LeftHand ->
            step.clefs.lower == Bass


{-| The measures whose struck notes, with their places in the measure and their lengths, are the same as those of an earlier measure.
Measures with no notes are not counted.
-}
repeatedMeasures : List Step -> Int
repeatedMeasures steps =
    let
        contents =
            List.Extra.groupWhile (\a b -> a.measureIndex == b.measureIndex) steps
                |> List.map (\( first, rest ) -> List.concatMap contentOf (first :: rest))
                |> List.filter (not << List.isEmpty)
    in
    List.length contents - List.length (List.Extra.unique contents)


contentOf : Step -> List ( Float, Int, Float )
contentOf step =
    List.map (\note -> ( step.timestamp - step.measureStart, note.midi, note.durationWholeNotes )) (struck step)


struck : Step -> List Note
struck step =
    List.filter (not << .tiedFromPrevious) step.notes


encode : HandFit -> Encode.Value
encode hand =
    Encode.object
        [ ( "span", Encode.int hand.span )
        , ( "longestLeap", Encode.int hand.longestLeap )
        , ( "notesPerMeasure", Encode.float hand.notesPerMeasure )
        , ( "legerLines", Encode.int hand.legerLines )
        , ( "isInUsualClef", Encode.bool hand.isInUsualClef )
        , ( "distinctPitches", Encode.int hand.distinctPitches )
        , ( "repeatedMeasures", Encode.int hand.repeatedMeasures )
        ]


decoder : Decoder HandFit
decoder =
    Decode.map7 HandFit
        (Decode.field "span" Decode.int)
        (Decode.field "longestLeap" Decode.int)
        (Decode.field "notesPerMeasure" Decode.float)
        (Decode.field "legerLines" Decode.int)
        (Decode.field "isInUsualClef" Decode.bool)
        (Decode.field "distinctPitches" Decode.int)
        (Decode.field "repeatedMeasures" Decode.int)
