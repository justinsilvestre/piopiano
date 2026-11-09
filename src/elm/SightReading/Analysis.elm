module SightReading.Analysis exposing (Analysing, Analysis, Candidate, HandPatternIds, Progress(..), analyse, begin, continue, decoder, encode, fit, isCurrent, pieceIdOf, version)

{-| What is known about a piece for sight-reading: its candidate excerpts, the patterns each contains, and the measurements a level is checked against.
It is computed in the background and kept as a cache, so it can always be recomputed.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (ChosenKey(..), Key)
import Score.KeyFinding as KeyFinding
import Score.Measure as Measure exposing (Measure, TimeSignature)
import Score.Step exposing (Step)
import SightReading.Fingerprint as Fingerprint
import SightReading.HandMeasurement as HandMeasurement
import SightReading.HandTexture as HandTexture
import SightReading.Level as Level exposing (HandFit)
import SightReading.Segment as Segment exposing (Segment)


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
    }


type alias HandPatternIds =
    { right : List String
    , left : List String
    }


{-| Increase this whenever segmentation, pattern detection, the candidate's measurements, or their stored form change, so that analyses are redone.
What is worked out from the candidates has a version of its own, in `SightReading.PieceIndex`.
-}
version : Int
version =
    11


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
            }
    in
    if segment.rightRange /= Nothing && segment.leftRange /= Nothing && Level.fitsShape 2 (fit candidate) then
        { candidate | handPatternIds = Just { right = detectPatterns (inHand RightHand steps), left = detectPatterns (inHand LeftHand steps) } }

    else
        candidate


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
    Decode.map6 (\partial handPatternIds rightHand leftHand peak fingerprint -> partial handPatternIds rightHand leftHand peak fingerprint)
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
