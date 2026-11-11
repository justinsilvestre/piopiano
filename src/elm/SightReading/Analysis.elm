module SightReading.Analysis exposing (Analysing, Analysis, Candidate, HandPatternIds, Progress(..), Variant, analyse, begin, continue, decoder, encode, fit, isCurrent, noVariants, pieceIdOf, variantFor, version)

{-| What is known about a piece for sight-reading: its candidate excerpts, the patterns each contains, and the measurements a level is checked against.
It is computed in the background and kept as a cache, so it can always be recomputed.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (ChosenKey(..), Key)
import Score.Measure as Measure exposing (Measure, TimeSignature)
import Score.Step exposing (Step)
import SightReading.AdaptationCode as AdaptationCode
import SightReading.Cutting as Cutting exposing (Cutting, Frame)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.HandMeasurement as HandMeasurement
import SightReading.Level as Level exposing (HandFit)
import SightReading.MeasureParts as MeasureParts exposing (MeasureParts)
import SightReading.Measured as Measured exposing (Measured)
import SightReading.Segment as Segment exposing (Segment)
import SightReading.Variants as Variants


type alias Analysis =
    { pieceId : String
    , analyserVersion : Int
    , candidates : List Candidate
    }


{-| A candidate excerpt. `timeSignature`, `fifths` (the key signature as sharps or flats), and `tempoBpm` are those at its first step.
`key` is the key worked out from its notes, if one stands out,
and `maxNotesRight` and `maxNotesLeft` the most notes each hand holds down at once, counting notes still sounding from earlier steps.
`rightHand` and `leftHand` measure each hand's part, and are nothing for a hand that does not play.
`handPatternIds` are the ids of the patterns in each hand's part alone, worked out only for candidates
that both hands play and that are short enough to be read with one hand at Level 2 and below.
`busiestHalfNote` is the most times both hands strike within any half note's length, each hand's strike counting once,
and `fingerprint` identifies its music whatever its key, so that a passage the piece repeats is offered once.
`longestIrregularTuplet` is the most notes in one tuplet whose notes do not divide evenly among the beats it spans, or 0 when it has none.
`variants` measure the music again as the adaptations that change its notes or rhythm would leave it, in the order they are preferred.
-}
type alias Candidate =
    { segment : Segment
    , patternIds : List String
    , timeSignature : TimeSignature
    , fifths : Int
    , key : Maybe Key
    , maxNotesRight : Int
    , maxNotesLeft : Int
    , tempoBpm : Int
    , handPatternIds : Maybe HandPatternIds
    , rightHand : Maybe HandFit
    , leftHand : Maybe HandFit
    , busiestHalfNote : Int
    , fingerprint : Int
    , longestIrregularTuplet : Int
    , variants : List Variant
    }


{-| The candidate's music measured again as some adaptations that change its notes or rhythm would leave it.
-}
type alias Variant =
    Variants.Variant


noVariants : List Variant
noVariants =
    []


{-| The variant that measures the music as the given adaptations leave it, or nothing when they change neither its notes nor its rhythm.
-}
variantFor : List Adaptation -> Candidate -> Maybe Variant
variantFor adaptations candidate =
    let
        reworkings =
            List.filter isReworking adaptations

        isSameSet variant =
            List.length variant.adaptations == List.length reworkings && List.all (\each -> List.member each reworkings) variant.adaptations
    in
    List.Extra.find isSameSet candidate.variants


isReworking : Adaptation -> Bool
isReworking adaptation =
    case adaptation of
        Transposed _ ->
            False

        OneHand _ ->
            False

        _ ->
            True


type alias HandPatternIds =
    Measured.HandPatternIds


{-| Increase this whenever segmentation, pattern detection, the candidate's measurements, or their stored form change, so that analyses are redone.
What is worked out from the candidates has a version of its own, in `SightReading.PieceIndex`.
-}
version : Int
version =
    19


{-| Every excerpt length, in measures, that any level allows.
-}
lengths : List Int
lengths =
    [ 4, 6, 8, 12, 16, 20, 24, 32 ]


isCurrent : Analysis -> Bool
isCurrent analysis =
    analysis.analyserVersion == version


{-| Analyses a piece.
-}
analyse : String -> List Measure -> List Step -> Analysis
analyse pieceId measures steps =
    finish (begin pieceId measures steps)


finish : Analysing -> Analysis
finish analysing =
    case continue analysing of
        Unfinished rest ->
            finish rest

        Finished analysis ->
            analysis


{-| The analysis of a piece under way, which can be carried out a little at a time so that a long piece does not hold up everything else.
-}
type Analysing
    = Analysing
        { pieceId : String
        , cutting : Cutting
        , starts : List Int
        , measureParts : MeasureParts
        , described : List Candidate
        }


type Progress
    = Unfinished Analysing
    | Finished Analysis


begin : String -> List Measure -> List Step -> Analysing
begin pieceId measures steps =
    let
        cutting =
            Cutting.prepare lengths measures steps
    in
    Analysing
        { pieceId = pieceId
        , cutting = cutting
        , starts = Cutting.starts cutting
        , measureParts = MeasureParts.init (Cutting.measureSteps cutting)
        , described = []
        }


pieceIdOf : Analysing -> String
pieceIdOf (Analysing analysing) =
    analysing.pieceId


{-| Takes the analysis a step further, describing the candidates that begin at a few more measures.
-}
continue : Analysing -> Progress
continue analysing =
    continueFor workPerTurn analysing


{-| How much work `continue` does before it stops, counted as notes measured, plus a fixed amount for each candidate and each of its variants.
At this amount, a turn takes a few tens of milliseconds for the longest built-in pieces.
-}
workPerTurn : Int
workPerTurn =
    2000


workPerCandidate : Int
workPerCandidate =
    10


continueFor : Int -> Analysing -> Progress
continueFor work (Analysing analysing) =
    case analysing.starts of
        [] ->
            Finished { pieceId = analysing.pieceId, analyserVersion = version, candidates = List.reverse analysing.described }

        start :: later ->
            if work <= 0 then
                Unfinished (Analysing analysing)

            else
                let
                    frames =
                        Cutting.framesAt analysing.cutting start

                    ( described, measureParts ) =
                        List.foldl describeInto ( analysing.described, MeasureParts.forgetBefore (List.foldl (.first >> min) start frames) analysing.measureParts ) frames

                    done =
                        MeasureParts.notesMeasured measureParts - MeasureParts.notesMeasured analysing.measureParts + workPerCandidate * List.sum (List.map (.variants >> List.length >> (+) 1) (List.take (List.length frames) described))
                in
                continueFor (work - done) (Analysing { analysing | starts = later, described = described, measureParts = measureParts })


describeInto : Frame -> ( List Candidate, MeasureParts ) -> ( List Candidate, MeasureParts )
describeInto frame ( described, measureParts ) =
    case MeasureParts.measured [] frame.first frame.last measureParts of
        ( Just measured, next ) ->
            let
                ( candidate, after ) =
                    describe frame measured next
            in
            ( candidate :: described, after )

        ( Nothing, next ) ->
            ( described, next )


{-| The measurements of a candidate that a level's bounds are checked against. A pickup measure does not count towards the length.
-}
fit : Candidate -> Level.Fit
fit candidate =
    { measures = candidate.segment.lastMeasure - candidate.segment.firstMeasure + 1 - pickupMeasures candidate.segment
    , timeSignature = candidate.timeSignature
    , fifths = candidate.fifths
    , mode = Maybe.map .mode candidate.key
    , maxNotesPerHand = max candidate.maxNotesRight candidate.maxNotesLeft
    , tempoBpm = candidate.tempoBpm
    , hands = List.filterMap identity [ candidate.rightHand, candidate.leftHand ]
    , ranges = List.filterMap identity [ Maybe.map2 (\_ range -> range) candidate.rightHand candidate.segment.rightRange, Maybe.map2 (\_ range -> range) candidate.leftHand candidate.segment.leftRange ]
    , busiestHalfNote = candidate.busiestHalfNote
    , closure = candidate.segment.closure
    }


pickupMeasures : Segment -> Int
pickupMeasures segment =
    if segment.hasPickup then
        1

    else
        0


{-| Describes a candidate from its music as written, and then its variants.
-}
describe : Frame -> Measured -> MeasureParts -> ( Candidate, MeasureParts )
describe frame measured given =
    let
        key =
            Measured.key measured

        ( segment, measureParts ) =
            Segment.measureAsWritten frame given (Segment.measure frame given key measured)

        first =
            List.head measured.opening

        candidate =
            { segment = segment
            , patternIds = Measured.patternIds key measured
            , timeSignature = first |> Maybe.map .timeSignature |> Maybe.withDefault { beats = 4, beatType = 4 }
            , fifths = first |> Maybe.map (.keySignature >> .fifths) |> Maybe.withDefault 0
            , key = key
            , maxNotesRight = Measured.mostHeld RightHand measured
            , maxNotesLeft = Measured.mostHeld LeftHand measured
            , tempoBpm = first |> Maybe.map (.bpm >> round) |> Maybe.withDefault 0
            , handPatternIds = Nothing
            , rightHand = Measured.handFit segment key RightHand measured
            , leftHand = Measured.handFit segment key LeftHand measured
            , busiestHalfNote = Measured.busiestHalfNote measured
            , fingerprint = Measured.fingerprint measured
            , longestIrregularTuplet = Measured.longestIrregularTuplet measured
            , variants = noVariants
            }

        ( variants, next ) =
            Variants.variantsOf { fit = fit candidate, segment = segment, key = key, maxNotesRight = candidate.maxNotesRight, measured = measured } measureParts
    in
    ( { candidate
        | handPatternIds =
            if Level.fitsShape oneHandLevel (fit candidate) then
                Measured.handPatternIds measured

            else
                Nothing
        , variants = variants
      }
    , next
    )


{-| The highest level at which an excerpt may be read with one hand.
-}
oneHandLevel : Int
oneHandLevel =
    2


encode : Analysis -> Encode.Value
encode analysis =
    Encode.object
        [ ( "pieceId", Encode.string analysis.pieceId )
        , ( "analyserVersion", Encode.int analysis.analyserVersion )
        , ( "candidates", Encode.list encodeCandidate analysis.candidates )
        ]


encodeCandidate : Candidate -> Encode.Value
encodeCandidate candidate =
    Encode.object
        [ ( "segment", Segment.encode candidate.segment )
        , ( "patternIds", Encode.list Encode.string candidate.patternIds )
        , ( "timeSignature", Encode.object [ ( "beats", Encode.int candidate.timeSignature.beats ), ( "beatType", Encode.int candidate.timeSignature.beatType ) ] )
        , ( "fifths", Encode.int candidate.fifths )
        , ( "key", candidate.key |> Maybe.map (ChoseKey >> Key.encodeChosen) |> Maybe.withDefault Encode.null )
        , ( "maxNotesRight", Encode.int candidate.maxNotesRight )
        , ( "maxNotesLeft", Encode.int candidate.maxNotesLeft )
        , ( "tempoBpm", Encode.int candidate.tempoBpm )
        , ( "handPatternIds", candidate.handPatternIds |> Maybe.map encodeHandPatternIds |> Maybe.withDefault Encode.null )
        , ( "rightHand", encodeHand candidate.rightHand )
        , ( "leftHand", encodeHand candidate.leftHand )
        , ( "busiestHalfNote", Encode.int candidate.busiestHalfNote )
        , ( "fingerprint", Encode.int candidate.fingerprint )
        , ( "longestIrregularTuplet", Encode.int candidate.longestIrregularTuplet )
        , ( "variants", Encode.list encodeVariant candidate.variants )
        ]


encodeVariant : Variant -> Encode.Value
encodeVariant variant =
    Encode.object
        [ ( "adaptations", Encode.int (AdaptationCode.fromAdaptations variant.adaptations) )
        , ( "patternIds", Encode.list Encode.string variant.patternIds )
        , ( "handPatternIds", variant.handPatternIds |> Maybe.map encodeHandPatternIds |> Maybe.withDefault Encode.null )
        , ( "maxNotesRight", Encode.int variant.maxNotesRight )
        , ( "maxNotesLeft", Encode.int variant.maxNotesLeft )
        , ( "rightHand", encodeHand variant.rightHand )
        , ( "leftHand", encodeHand variant.leftHand )
        , ( "rightRange", Segment.encodeRange variant.rightRange )
        , ( "leftRange", Segment.encodeRange variant.leftRange )
        , ( "busiestHalfNote", Encode.int variant.busiestHalfNote )
        , ( "notesPerMeasure", Encode.float variant.notesPerMeasure )
        , ( "longestLeap", Encode.int variant.longestLeap )
        ]


encodeHand : Maybe HandFit -> Encode.Value
encodeHand hand =
    hand |> Maybe.map HandMeasurement.encode |> Maybe.withDefault Encode.null


encodeHandPatternIds : HandPatternIds -> Encode.Value
encodeHandPatternIds ids =
    Encode.object [ ( "right", Encode.list Encode.string ids.right ), ( "left", Encode.list Encode.string ids.left ) ]


decoder : Decoder Analysis
decoder =
    Decode.map3 Analysis
        (Decode.field "pieceId" Decode.string)
        (Decode.field "analyserVersion" Decode.int)
        (Decode.field "candidates" (Decode.list candidateDecoder))


{-| Candidates stored by earlier versions lack some measurements. They decode with defaults, and their analysis is redone because its version is not current.
-}
candidateDecoder : Decoder Candidate
candidateDecoder =
    Decode.map8 (\partial handPatternIds rightHand leftHand peak fingerprint irregularTuplet variants -> partial handPatternIds rightHand leftHand peak fingerprint irregularTuplet variants)
        (Decode.map8 Candidate
            (Decode.field "segment" Segment.decoder)
            (Decode.field "patternIds" (Decode.list Decode.string))
            (orDefault "timeSignature" Measure.timeSignatureDecoder { beats = 4, beatType = 4 })
            (orDefault "fifths" Decode.int 0)
            (orDefault "key" keyDecoder Nothing)
            (orDefault "maxNotesRight" Decode.int 0)
            (orDefault "maxNotesLeft" Decode.int 0)
            (orDefault "tempoBpm" Decode.int 0)
        )
        (orDefault "handPatternIds" (Decode.nullable handPatternIdsDecoder) Nothing)
        (orDefault "rightHand" (Decode.nullable HandMeasurement.decoder) Nothing)
        (orDefault "leftHand" (Decode.nullable HandMeasurement.decoder) Nothing)
        (orDefault "busiestHalfNote" Decode.int 0)
        (orDefault "fingerprint" Decode.int 0)
        (orDefault "longestIrregularTuplet" Decode.int 0)
        (orDefault "variants" (Decode.oneOf [ Decode.list variantDecoder, Decode.succeed noVariants ]) noVariants)


variantDecoder : Decoder Variant
variantDecoder =
    Decode.map8 Variants.Variant
        (Decode.field "adaptations" (Decode.map AdaptationCode.toAdaptations Decode.int))
        (Decode.field "patternIds" (Decode.list Decode.string))
        (Decode.field "handPatternIds" (Decode.nullable handPatternIdsDecoder))
        (Decode.field "maxNotesRight" Decode.int)
        (Decode.field "maxNotesLeft" Decode.int)
        (Decode.field "rightHand" (Decode.nullable HandMeasurement.decoder))
        (Decode.field "leftHand" (Decode.nullable HandMeasurement.decoder))
        (Decode.field "rightRange" Segment.rangeDecoder)
        |> andMap (Decode.field "leftRange" Segment.rangeDecoder)
        |> andMap (Decode.field "busiestHalfNote" Decode.int)
        |> andMap (Decode.field "notesPerMeasure" Decode.float)
        |> andMap (Decode.field "longestLeap" Decode.int)


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap =
    Decode.map2 (|>)


handPatternIdsDecoder : Decoder HandPatternIds
handPatternIdsDecoder =
    Decode.map2 Measured.HandPatternIds
        (Decode.field "right" (Decode.list Decode.string))
        (Decode.field "left" (Decode.list Decode.string))


orDefault : String -> Decoder a -> a -> Decoder a
orDefault name valueDecoder fallback =
    Decode.maybe (Decode.field name Decode.value)
        |> Decode.andThen
            (\present ->
                if present == Nothing then
                    Decode.succeed fallback

                else
                    Decode.field name valueDecoder
            )


keyDecoder : Decoder (Maybe Key)
keyDecoder =
    Decode.nullable Key.chosenDecoder
        |> Decode.map
            (\chosen ->
                case chosen of
                    Just (ChoseKey key) ->
                        Just key

                    _ ->
                        Nothing
            )
