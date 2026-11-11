module SightReading.Segment exposing (Segment, candidates, decoder, encode, encodeRange, measure, rangeDecoder)

{-| A candidate excerpt for sight-reading, as `SightReading.Cutting` finds it, with the measurements that segmentation records for it.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Hand as Hand exposing (Hand(..))
import Score.Key as Key exposing (Key)
import Score.Measure exposing (Measure)
import Score.Step exposing (Step)
import SightReading.Cutting as Cutting exposing (Frame)
import SightReading.MeasureParts as MeasureParts exposing (MeasureParts)
import SightReading.Measured as Measured exposing (Measured)
import SightReading.Part.HandFit as HandFit
import SightReading.PhraseEdges as PhraseEdges


{-| A run of written measures, identified by their position in the score from 0, inclusive.
`hasPickup` says that the run begins with the piece's pickup measure, which does not count towards its length.
`rightRange` and `leftRange` are the lowest and highest MIDI numbers each hand plays,
`longestLeap` the largest move in semitones between consecutive notes in one hand,
and `notesPerMeasure` the number of notes struck per full measure.
`closure` runs from 0 to 1 and is higher the more self-contained the run sounds.
`crossesSection` tells that the run carries on past a double bar or repeat sign into another section,
which makes it no excerpt for an exercise, though it still helps to grade the piece.
`tiedIn` lists the hands whose first note is held over from the measure before, and `leadsOn` the hands whose part leads on into the music after the run,
so that an excerpt of the run would start or stop where a phrase does not.
-}
type alias Segment =
    { firstMeasure : Int
    , lastMeasure : Int
    , hasPickup : Bool
    , rightRange : Maybe ( Int, Int )
    , leftRange : Maybe ( Int, Int )
    , longestLeap : Int
    , notesPerMeasure : Float
    , closure : Float
    , crossesSection : Bool
    , tiedIn : List Hand
    , leadsOn : List Hand
    }


encode : Segment -> Encode.Value
encode segment =
    Encode.object
        [ ( "firstMeasure", Encode.int segment.firstMeasure )
        , ( "lastMeasure", Encode.int segment.lastMeasure )
        , ( "hasPickup", Encode.bool segment.hasPickup )
        , ( "rightRange", encodeRange segment.rightRange )
        , ( "leftRange", encodeRange segment.leftRange )
        , ( "longestLeap", Encode.int segment.longestLeap )
        , ( "notesPerMeasure", Encode.float segment.notesPerMeasure )
        , ( "closure", Encode.float segment.closure )
        , ( "crossesSection", Encode.bool segment.crossesSection )
        , ( "tiedIn", Encode.list encodeHand segment.tiedIn )
        , ( "leadsOn", Encode.list encodeHand segment.leadsOn )
        ]


encodeHand : Hand -> Encode.Value
encodeHand hand =
    case hand of
        RightHand ->
            Encode.string "right"

        LeftHand ->
            Encode.string "left"


encodeRange : Maybe ( Int, Int ) -> Encode.Value
encodeRange range =
    case range of
        Just ( low, high ) ->
            Encode.list Encode.int [ low, high ]

        Nothing ->
            Encode.null


decoder : Decoder Segment
decoder =
    Decode.map4 (\partial crosses tiedIn leadsOn -> partial crosses tiedIn leadsOn)
        (Decode.map8 Segment
            (Decode.field "firstMeasure" Decode.int)
            (Decode.field "lastMeasure" Decode.int)
            (Decode.field "hasPickup" Decode.bool)
            (Decode.field "rightRange" rangeDecoder)
            (Decode.field "leftRange" rangeDecoder)
            (Decode.field "longestLeap" Decode.int)
            (Decode.field "notesPerMeasure" Decode.float)
            (Decode.field "closure" Decode.float)
        )
        (Decode.maybe (Decode.field "crossesSection" Decode.bool) |> Decode.map (Maybe.withDefault False))
        (handsDecoder "tiedIn")
        (handsDecoder "leadsOn")


handsDecoder : String -> Decoder (List Hand)
handsDecoder field =
    Decode.maybe (Decode.field field (Decode.list Hand.decoder)) |> Decode.map (Maybe.withDefault [])


rangeDecoder : Decoder (Maybe ( Int, Int ))
rangeDecoder =
    Decode.nullable (Decode.map2 Tuple.pair (Decode.index 0 Decode.int) (Decode.index 1 Decode.int))


tonicBonus : Float
tonicBonus =
    0.4


{-| The candidate excerpts of a piece, each with one of the given lengths in measures, ordered by where they begin and then by length.
-}
candidates : List Int -> List Measure -> List Step -> List Segment
candidates lengths measures steps =
    let
        cutting =
            Cutting.prepare lengths measures steps
    in
    List.concatMap (Cutting.framesAt cutting) (Cutting.starts cutting)
        |> List.foldl
            (\frame ( found, measureParts ) ->
                let
                    ( measured, next ) =
                        MeasureParts.measured [] frame.first frame.last measureParts
                in
                ( List.filterMap identity [ Maybe.map (\music -> measure frame next (Measured.key music) music) measured ] ++ found, next )
            )
            ( [], MeasureParts.init (Cutting.measureSteps cutting) )
        |> Tuple.first
        |> List.reverse


{-| The segment of a frame, measured from its music as written, with the key worked out from it. The steps of the measures before and after it in the score
tell which hands are tied in from before it and which lead on past it.
-}
measure : Frame -> MeasureParts -> Maybe Key -> Measured -> Segment
measure frame measureParts key measured =
    let
        opening =
            MeasureParts.stepsAt frame.first measureParts

        following =
            MeasureParts.stepsAt (frame.last + 1) measureParts

        tiedIn =
            List.filter (\hand -> PhraseEdges.opensTiedIn hand opening) [ RightHand, LeftHand ]
    in
    { firstMeasure = frame.first
    , lastMeasure = frame.last
    , hasPickup = frame.hasPickup
    , rightRange = measured.rightRange
    , leftRange = measured.leftRange
    , longestLeap = Measured.longestLeap measured
    , notesPerMeasure = toFloat measured.struck / frame.fullMeasures
    , closure = closureOf key measured frame.strength
    , crossesSection = frame.crossesSection
    , tiedIn = tiedIn
    , leadsOn = List.filter (\hand -> leadsOnFrom key measured (List.member hand tiedIn) hand following) [ RightHand, LeftHand ]
    }


closureOf : Maybe Key -> Measured -> Float -> Float
closureOf key measured strength =
    if endsOnTonic key measured then
        min 1 (strength + tonicBonus)

    else
        strength


{-| Whether the lowest note of the last chord in the lower hand is the tonic of the key worked out for the music.
The lower hand is the left hand, or the right hand when the left hand does not play.
-}
endsOnTonic : Maybe Key -> Measured -> Bool
endsOnTonic key measured =
    let
        lowerHand =
            case measured.leftRange of
                Just _ ->
                    LeftHand

                Nothing ->
                    RightHand
    in
    Maybe.map2 (\found midi -> modBy 12 midi == Key.pitchClassOf found.tonic) key (Measured.handRun lowerHand measured).lastBass
        |> Maybe.withDefault False


{-| Whether the hand's part leads on into the music that follows, given the steps of the measure after it, as `SightReading.PhraseEdges.leadsOn` tells.
-}
leadsOnFrom : Maybe Key -> Measured -> Bool -> Hand -> List Step -> Bool
leadsOnFrom key measured isTiedIn hand following =
    let
        run =
            Measured.handRun hand measured
    in
    case ( HandFit.lastStrikes run, Measured.lastStep measured ) of
        ( last :: earlier, Just lastStep ) ->
            PhraseEdges.leadsOnWith key
                hand
                { measure = PhraseEdges.spanOf lastStep
                , last = last
                , before = List.head earlier
                , setsOff = HandFit.setsOffAfterHeldNote isTiedIn run
                , marksDynamic = measured.lastMarksDynamic
                , next = PhraseEdges.firstStrikeOn hand following
                }

        _ ->
            False
