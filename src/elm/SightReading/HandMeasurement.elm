module SightReading.HandMeasurement exposing (decoder, encode, measure)

{-| Measures one hand's part of a candidate excerpt, so that a level can check each hand that plays, and the hand alone when the other is left out.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key)
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Note, Step)
import SightReading.DetectPitch as DetectPitch
import SightReading.Fingerprint as Fingerprint
import SightReading.HandTexture as HandTexture
import SightReading.Level exposing (HandFit)
import SightReading.Melody as Melody
import SightReading.PhraseEdges as PhraseEdges
import SightReading.Phrasing as Phrasing exposing (Tonality)
import SightReading.Segment as Segment exposing (Segment)


{-| The measurements of a hand's part in the steps of a segment, or nothing when the hand does not play.
The notes per measure are the segment's share for the hand, by the notes it strikes.
How the part meets the music around it in the score is taken from the segment, since the steps hold only the segment's own measures.
The key, worked out from the notes if one stands out, tells which notes are outside it.
-}
measure : Segment -> Maybe Key -> Hand -> List Step -> Maybe HandFit
measure segment key hand steps =
    rangeOf hand segment
        |> Maybe.map (\_ -> measureWithin (Phrasing.tonalityOf key (List.head steps |> Maybe.map (.keySignature >> .fifths) |> Maybe.withDefault 0)) segment hand steps)


measureWithin : Tonality -> Segment -> Hand -> List Step -> HandFit
measureWithin tonality segment hand steps =
    let
        own =
            List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes }) steps
    in
    { span = rangeOf hand segment |> Maybe.map (\( low, high ) -> high - low) |> Maybe.withDefault 0
    , longestLeap = Segment.longestLeapOf hand steps
    , notesPerMeasure = segment.notesPerMeasure * toFloat (List.length (List.concatMap struck own)) / toFloat (max 1 (List.length (List.concatMap struck steps)))
    , legerLines = DetectPitch.mostLegerLines own
    , isInUsualClef = List.all (isInUsualClef hand) steps
    , distinctPitches = List.concatMap struck own |> List.map .midi |> List.Extra.unique |> List.length
    , repeatedMeasures = repeatedMeasures own
    , busiestHalfNote = HandTexture.busiestHalfNote [ hand ] steps
    , shortestValue = HandTexture.shortestValue hand steps
    , offBeatAlone = HandTexture.offBeatAlone hand steps
    , movesWhileHolding = HandTexture.movesWhileHolding hand steps
    , restShare = Phrasing.restShare hand steps
    , silentDownbeats = Phrasing.silentDownbeats segment.hasPickup hand steps
    , endsOnChromatic = Phrasing.endsOnChromatic tonality hand steps
    , endsOnLeadingNote = Phrasing.endsOnLeadingNote tonality hand steps
    , stepwiseShare = Melody.stepwiseShare hand steps
    , commonestFigure = Melody.commonestFigure hand steps
    , leadingRest = PhraseEdges.leadingRest segment.hasPickup hand steps
    , startsOnTail = PhraseEdges.startsOnTail segment.hasPickup hand steps || List.member hand segment.tiedIn
    , endsOnPickup = PhraseEdges.endsOnPickup hand steps || List.member hand segment.leadsOn
    , endsMidRun = PhraseEdges.endsMidRun hand steps
    , measurePrints = Fingerprint.ofMeasures own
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
        , ( "busiestHalfNote", Encode.int hand.busiestHalfNote )
        , ( "shortestValue", Encode.float hand.shortestValue )
        , ( "offBeatAlone", Encode.float hand.offBeatAlone )
        , ( "movesWhileHolding", Encode.int hand.movesWhileHolding )
        , ( "restShare", Encode.float hand.restShare )
        , ( "silentDownbeats", Encode.int hand.silentDownbeats )
        , ( "endsOnChromatic", Encode.bool hand.endsOnChromatic )
        , ( "endsOnLeadingNote", Encode.bool hand.endsOnLeadingNote )
        , ( "stepwiseShare", Encode.float hand.stepwiseShare )
        , ( "commonestFigure", Encode.int hand.commonestFigure )
        , ( "leadingRest", Encode.float hand.leadingRest )
        , ( "startsOnTail", Encode.bool hand.startsOnTail )
        , ( "endsOnPickup", Encode.bool hand.endsOnPickup )
        , ( "endsMidRun", Encode.bool hand.endsMidRun )
        , ( "measurePrints", Encode.list Encode.int hand.measurePrints )
        ]


decoder : Decoder HandFit
decoder =
    Decode.map8 HandFit
        (Decode.field "span" Decode.int)
        (Decode.field "longestLeap" Decode.int)
        (Decode.field "notesPerMeasure" Decode.float)
        (Decode.field "legerLines" Decode.int)
        (Decode.field "isInUsualClef" Decode.bool)
        (Decode.field "distinctPitches" Decode.int)
        (Decode.field "repeatedMeasures" Decode.int)
        (Decode.field "busiestHalfNote" Decode.int)
        |> andMap (Decode.field "shortestValue" Decode.float)
        |> andMap (Decode.field "offBeatAlone" Decode.float)
        |> andMap (Decode.field "movesWhileHolding" Decode.int)
        |> andMap (Decode.field "restShare" Decode.float)
        |> andMap (Decode.field "silentDownbeats" Decode.int)
        |> andMap (Decode.field "endsOnChromatic" Decode.bool)
        |> andMap (Decode.field "endsOnLeadingNote" Decode.bool)
        |> andMap (Decode.field "stepwiseShare" Decode.float)
        |> andMap (Decode.field "commonestFigure" Decode.int)
        |> andMap (Decode.field "leadingRest" Decode.float)
        |> andMap (Decode.field "startsOnTail" Decode.bool)
        |> andMap (Decode.field "endsOnPickup" Decode.bool)
        |> andMap (Decode.field "endsMidRun" Decode.bool)
        |> andMap (Decode.field "measurePrints" (Decode.list Decode.int))


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap =
    Decode.map2 (|>)
