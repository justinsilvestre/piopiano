module SightReading.Analysis exposing (Analysing, Analysis, Candidate, HandPatternIds, Progress(..), Variant, analyse, begin, continue, decoder, encode, fit, isCurrent, noVariants, pieceIdOf, variantFor, version)

{-| What is known about a piece for sight-reading: its candidate excerpts, the patterns each contains, and the measurements a level is checked against.
It is computed in the background and kept as a cache, so it can always be recomputed.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (ChosenKey(..), Key)
import Score.KeyFinding as KeyFinding
import Score.Measure as Measure exposing (Measure, TimeSignature)
import Score.Step exposing (Step)
import SightReading.AdaptationCode as AdaptationCode
import SightReading.Augmentation as Augmentation
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Fingerprint as Fingerprint
import SightReading.HandMeasurement as HandMeasurement
import SightReading.HandTexture as HandTexture
import SightReading.Level as Level exposing (HandFit)
import SightReading.Reworking as Reworking exposing (Reworking)
import SightReading.Segment as Segment exposing (Segment)
import SightReading.TopVoice as TopVoice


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
that both hands play and that are short enough to be read with one hand at Levels 1 and 2.
`busiestHalfNote` is the most times both hands strike within any half note's length, each hand's strike counting once,
and `fingerprint` identifies its music whatever its key, so that a passage the piece repeats is offered once.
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
    , variants : List Variant
    }


{-| The candidate's music measured again as some adaptations that change its notes or rhythm would leave it.
`adaptations` are those adaptations, and the other fields mean what the candidate's fields of the same names mean,
or, for `rightRange`, `leftRange`, `notesPerMeasure`, and `longestLeap`, what its segment's do.
Variants are worked out only for candidates that they could bring down to one of the first levels.
-}
type alias Variant =
    { adaptations : List Adaptation
    , patternIds : List String
    , handPatternIds : Maybe HandPatternIds
    , maxNotesRight : Int
    , maxNotesLeft : Int
    , rightHand : Maybe HandFit
    , leftHand : Maybe HandFit
    , rightRange : Maybe ( Int, Int )
    , leftRange : Maybe ( Int, Int )
    , busiestHalfNote : Int
    , notesPerMeasure : Float
    , longestLeap : Int
    }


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
    { right : List String
    , left : List String
    }


{-| Increase this whenever segmentation, pattern detection, the candidate's measurements, or their stored form change, so that analyses are redone.
What is worked out from the candidates has a version of its own, in `SightReading.PieceIndex`.
-}
version : Int
version =
    13


{-| Every excerpt length, in measures, that any level allows.
-}
lengths : List Int
lengths =
    [ 4, 6, 8, 12, 16, 20, 24, 32 ]


isCurrent : Analysis -> Bool
isCurrent analysis =
    analysis.analyserVersion == version


{-| Analyses a piece, given a function that lists the ids of the patterns present in some steps.
-}
analyse : (List Step -> List String) -> String -> List Measure -> List Step -> Analysis
analyse detectPatterns pieceId measures steps =
    finish detectPatterns (begin pieceId measures steps)


finish : (List Step -> List String) -> Analysing -> Analysis
finish detectPatterns analysing =
    case continue detectPatterns analysing of
        Unfinished rest ->
            finish detectPatterns rest

        Finished analysis ->
            analysis


{-| The analysis of a piece under way, which can be carried out a little at a time so that a long piece does not hold up everything else.
-}
type Analysing
    = Analysing
        { pieceId : String
        , cutting : Segment.Cutting
        , starts : List Int
        , described : List Candidate
        }


type Progress
    = Unfinished Analysing
    | Finished Analysis


begin : String -> List Measure -> List Step -> Analysing
begin pieceId measures steps =
    let
        cutting =
            Segment.prepare lengths measures steps
    in
    Analysing { pieceId = pieceId, cutting = cutting, starts = Segment.starts cutting, described = [] }


pieceIdOf : Analysing -> String
pieceIdOf (Analysing analysing) =
    analysing.pieceId


{-| Takes the analysis a step further, describing the candidates that begin at a few more measures.
-}
continue : (List Step -> List String) -> Analysing -> Progress
continue detectPatterns analysing =
    continueFor workPerTurn detectPatterns analysing


{-| How much work `continue` does before it stops, counted as notes looked at, plus a fixed amount for each candidate.
At this amount, a turn takes a few tens of milliseconds for the longest built-in pieces.
-}
workPerTurn : Int
workPerTurn =
    2000


workPerCandidate : Int
workPerCandidate =
    40


continueFor : Int -> (List Step -> List String) -> Analysing -> Progress
continueFor work detectPatterns (Analysing analysing) =
    case analysing.starts of
        [] ->
            Finished { pieceId = analysing.pieceId, analyserVersion = version, candidates = List.reverse analysing.described }

        start :: later ->
            if work <= 0 then
                Unfinished (Analysing analysing)

            else
                let
                    stepsBySegment =
                        Segment.candidatesAt analysing.cutting start
                            |> List.map (\segment -> ( segment, Segment.stepsOf analysing.cutting segment ))

                    described =
                        List.map (\( segment, steps ) -> describe detectPatterns segment steps) stepsBySegment
                in
                continueFor (work - List.sum (List.map workOf stepsBySegment))
                    detectPatterns
                    (Analysing { analysing | starts = later, described = List.reverse described ++ analysing.described })


workOf : ( Segment, List Step ) -> Int
workOf ( _, steps ) =
    List.sum (List.map (.notes >> List.length) steps) + workPerCandidate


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
    , busiestHalfNote = candidate.busiestHalfNote
    , closure = candidate.segment.closure
    }


pickupMeasures : Segment -> Int
pickupMeasures segment =
    if segment.hasPickup then
        1

    else
        0


describe : (List Step -> List String) -> Segment -> List Step -> Candidate
describe detectPatterns segment steps =
    let
        first =
            List.head steps

        key =
            KeyFinding.ofSteps steps

        candidate =
            { segment = segment
            , patternIds = detectPatterns steps
            , timeSignature = first |> Maybe.map .timeSignature |> Maybe.withDefault { beats = 4, beatType = 4 }
            , fifths = first |> Maybe.map (.keySignature >> .fifths) |> Maybe.withDefault 0
            , key = key
            , maxNotesRight = mostHeldTogether RightHand steps
            , maxNotesLeft = mostHeldTogether LeftHand steps
            , tempoBpm = first |> Maybe.map (.bpm >> round) |> Maybe.withDefault 0
            , handPatternIds = Nothing
            , rightHand = HandMeasurement.measure segment key RightHand steps
            , leftHand = HandMeasurement.measure segment key LeftHand steps
            , busiestHalfNote = HandTexture.busiestHalfNote [ RightHand, LeftHand ] steps
            , fingerprint = Fingerprint.ofSteps steps
            , variants = noVariants
            }
    in
    { candidate
        | handPatternIds = handPatternIdsOf detectPatterns segment (Level.fitsShape oneHandLevel (fit candidate)) steps
        , variants = variantsOf detectPatterns candidate steps
    }


{-| The ids of the patterns in each hand's part alone, for music that both hands play and that is short enough to be read with one hand.
-}
handPatternIdsOf : (List Step -> List String) -> Segment -> Bool -> List Step -> Maybe HandPatternIds
handPatternIdsOf detectPatterns segment isShortEnough steps =
    if segment.rightRange /= Nothing && segment.leftRange /= Nothing && isShortEnough then
        Just { right = detectPatterns (inHand RightHand steps), left = detectPatterns (inHand LeftHand steps) }

    else
        Nothing


{-| The highest level at which an excerpt may be read with one hand.
-}
oneHandLevel : Int
oneHandLevel =
    2


{-| The highest level that variants are worked out for.
-}
variantLevel : Int
variantLevel =
    3


{-| The variants of a candidate's music, the plainest first. Augmentation is tried only in a meter that it rewrites,
and the top voice only when the right hand plays more than one note at once.
Each of these, and the music as written, is then tried with lighter changes added where it needs them.
-}
variantsOf : (List Step -> List String) -> Candidate -> List Step -> List Variant
variantsOf detectPatterns candidate steps =
    let
        written =
            fit candidate

        augmentedShape =
            Augmentation.timeSignature candidate.timeSignature |> Maybe.map (\time -> { written | timeSignature = time })

        fitsShapeUpTo level shape =
            List.any (\each -> Level.fitsShape each shape) (List.range 1 level)

        augmentedFitsUpTo level =
            augmentedShape |> Maybe.map (fitsShapeUpTo level) |> Maybe.withDefault False

        topVoice =
            if candidate.maxNotesRight > 1 then
                Just { adaptations = [ TopVoiceOnly ], steps = TopVoice.steps steps }

            else
                Nothing

        augment reworking =
            Augmentation.steps reworking.steps |> Maybe.map (\augmented -> { adaptations = Augmented :: reworking.adaptations, steps = augmented })

        writtenReworkings =
            if fitsShapeUpTo variantLevel written then
                [ Just { adaptations = [], steps = steps }, topVoice ]

            else
                []

        augmentedReworkings =
            if augmentedFitsUpTo variantLevel then
                [ augment { adaptations = [], steps = steps }, Maybe.andThen augment topVoice ]

            else
                []

        measureAll isShortEnough reworkings =
            List.filterMap identity reworkings
                |> List.concatMap (\each -> each :: Reworking.lightened each)
                |> List.filter (\each -> not (List.isEmpty each.adaptations))
                |> List.map (variantOf detectPatterns candidate isShortEnough steps)
    in
    measureAll (fitsShapeUpTo oneHandLevel written) writtenReworkings
        ++ measureAll (augmentedFitsUpTo oneHandLevel) augmentedReworkings


{-| Measures a candidate's music again from the steps of a variant of it, which cover the same measures.
-}
variantOf : (List Step -> List String) -> Candidate -> Bool -> List Step -> Reworking -> Variant
variantOf detectPatterns candidate isShortEnough original reworking =
    let
        changed =
            reworking.steps

        segment =
            candidate.segment

        struckCount =
            List.concatMap (.notes >> List.filter (not << .tiedFromPrevious)) >> List.length

        measured =
            { segment
                | rightRange = Segment.rangeOf RightHand changed
                , leftRange = Segment.rangeOf LeftHand changed
                , notesPerMeasure = segment.notesPerMeasure * toFloat (struckCount changed) / toFloat (max 1 (struckCount original))
                , longestLeap = max (Segment.longestLeapOf RightHand changed) (Segment.longestLeapOf LeftHand changed)
            }
    in
    { adaptations = reworking.adaptations
    , patternIds = detectPatterns changed
    , handPatternIds = handPatternIdsOf detectPatterns measured isShortEnough changed
    , maxNotesRight = mostHeldTogether RightHand changed
    , maxNotesLeft = mostHeldTogether LeftHand changed
    , rightHand = HandMeasurement.measure measured candidate.key RightHand changed
    , leftHand = HandMeasurement.measure measured candidate.key LeftHand changed
    , rightRange = measured.rightRange
    , leftRange = measured.leftRange
    , busiestHalfNote = HandTexture.busiestHalfNote [ RightHand, LeftHand ] changed
    , notesPerMeasure = measured.notesPerMeasure
    , longestLeap = measured.longestLeap
    }


{-| The steps with only one hand's notes and rests.
-}
inHand : Hand -> List Step -> List Step
inHand hand =
    List.map (\step -> { step | notes = List.filter (\note -> note.hand == hand) step.notes, rests = List.filter (\rest -> rest.hand == hand) step.rests })


{-| The most notes a hand holds down at once: those it strikes at a step together with those it struck earlier that still sound.
-}
mostHeldTogether : Hand -> List Step -> Int
mostHeldTogether hand steps =
    List.foldl (holdAt hand) ( [], 0 ) steps |> Tuple.second


{-| Adds the notes a hand strikes at a step to those it still holds, each kept as where it starts and ends, and counts them.
A held note that starts after the step is let go, since a repeat takes the performance back to an earlier point.
-}
holdAt : Hand -> Step -> ( List ( Float, Float ), Int ) -> ( List ( Float, Float ), Int )
holdAt hand step ( held, most ) =
    let
        struck =
            List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes
                |> List.map (\note -> ( step.timestamp, step.timestamp + note.durationWholeNotes ))

        holding =
            struck ++ List.filter (\( start, end ) -> start <= step.timestamp && end > step.timestamp + tolerance) held
    in
    ( holding, max most (List.length holding) )


tolerance : Float
tolerance =
    1.0e-6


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
    Decode.map7 (\partial handPatternIds rightHand leftHand peak fingerprint variants -> partial handPatternIds rightHand leftHand peak fingerprint variants)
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
        (orDefault "variants" (Decode.oneOf [ Decode.list variantDecoder, Decode.succeed noVariants ]) noVariants)


variantDecoder : Decoder Variant
variantDecoder =
    Decode.map8 Variant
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
    Decode.map2 HandPatternIds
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
