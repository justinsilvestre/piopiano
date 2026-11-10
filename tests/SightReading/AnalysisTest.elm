module SightReading.AnalysisTest exposing (suite)

import Expect
import Json.Decode as Decode
import Json.Encode as Encode
import MeasureFixtures exposing (Bar, chords, measuresOf, stepsOf, withFifths, withTime)
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeyFinding as KeyFinding
import Score.KeySignature exposing (Mode(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Step)
import SightReading.Analysis as Analysis exposing (Analysis)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Segment as Segment exposing (Segment)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Analysis"
        [ analyseTests
        , turnTests
        , measurementTests
        , fitTests
        , currentTests
        , codecTests
        ]


analyseTests : Test
analyseTests =
    describe "analyse"
        [ test "attaches the ids the detector returns to every candidate" <|
            \_ ->
                analysed (\_ -> [ "fixed" ]) fourMeasures
                    |> .candidates
                    |> List.map .patternIds
                    |> Expect.equal [ [ "fixed" ] ]
        , test "gives the detector the steps of the candidate's measures" <|
            \_ ->
                analysed (\steps -> [ String.fromInt (List.length steps) ]) fourMeasures
                    |> .candidates
                    |> List.map .patternIds
                    |> Expect.equal [ [ "16" ] ]
        , test "gives the detector each hand's part alone for a short candidate both hands play" <|
            \_ ->
                analysed handsPlaying fourMeasures
                    |> .candidates
                    |> List.map .handPatternIds
                    |> Expect.equal [ Just { right = [ "right" ], left = [ "left" ] } ]
        , test "measures a candidate in 2/4 again with its note values doubled" <|
            \_ ->
                analysed noteCounts (List.repeat 4 (withTime 2 4 (chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ) ])))
                    |> .candidates
                    |> List.map (Analysis.variantFor [ Augmented ] >> Maybe.map .patternIds)
                    |> Expect.equal [ Just [ "16" ] ]
        , test "measures no augmentation of a candidate in 4/4" <|
            \_ ->
                analysed noteCounts fourMeasures
                    |> .candidates
                    |> List.map (Analysis.variantFor [ Augmented ])
                    |> Expect.equal [ Nothing ]
        , test "measures the right hand's top line of a candidate with chords in it" <|
            \_ ->
                analysed noteCounts (List.repeat 4 (chords [ ( ( 0, 4 ), [ 60, 64 ], [ 48 ] ) ]))
                    |> .candidates
                    |> List.map (Analysis.variantFor [ TopVoiceOnly ] >> Maybe.map .patternIds)
                    |> Expect.equal [ Just [ "8" ] ]
        , test "measures a candidate with chords of three notes again with its chords thinned" <|
            \_ ->
                analysed noteCounts leftHandTriads
                    |> .candidates
                    |> List.map (Analysis.variantFor [ ThinnedChords ] >> Maybe.map .maxNotesLeft)
                    |> Expect.equal [ Just 2 ]
        , test "measures a candidate high above the treble staff again with its right hand an octave lower" <|
            \_ ->
                analysed noteCounts (List.repeat 4 (chords [ ( ( 0, 4 ), [ 88 ], [ 48 ] ) ]))
                    |> .candidates
                    |> List.map (Analysis.variantFor [ OctaveShift RightHand -1 ] >> Maybe.andThen .rightRange)
                    |> Expect.equal [ Just ( 76, 76 ) ]
        , test "measures the top line of a candidate with its left hand's chords thinned" <|
            \_ ->
                analysed noteCounts leftHandTriads
                    |> .candidates
                    |> List.map (Analysis.variantFor [ TopVoiceOnly, ThinnedChords ] >> Maybe.map .patternIds)
                    |> Expect.equal [ Just [ "12" ] ]
        , test "records the piece id" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> .pieceId
                    |> Expect.equal "piece-1"
        , test "records the current analyser version" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> .analyserVersion
                    |> Expect.equal Analysis.version
        ]


turnTests : Test
turnTests =
    describe "begin and continue, for a long piece"
        [ test "take more than one turn" <|
            \_ ->
                inTurns longPiece
                    |> Tuple.first
                    |> Expect.greaterThan 1
        , test "end with the same analysis as analyse" <|
            \_ ->
                inTurns longPiece
                    |> Tuple.second
                    |> Expect.equal (analysed (\steps -> [ String.fromInt (List.length steps) ]) longPiece)
        ]


{-| Analyses a piece a turn at a time, counting the turns.
-}
inTurns : List Bar -> ( Int, Analysis )
inTurns bars =
    continueCounting 1 (Analysis.begin "piece-1" (measuresOf bars) (stepsOf bars))


continueCounting : Int -> Analysis.Analysing -> ( Int, Analysis )
continueCounting turns analysing =
    case Analysis.continue (\steps -> [ String.fromInt (List.length steps) ]) analysing of
        Analysis.Unfinished next ->
            continueCounting (turns + 1) next

        Analysis.Finished analysis ->
            ( turns, analysis )


longPiece : List Bar
longPiece =
    List.repeat 128 running


measurementTests : Test
measurementTests =
    describe "analyse measures each candidate"
        [ test "taking the time signature at its first step" <|
            \_ ->
                firstCandidate (List.repeat 4 (withTime 3 4 waltz))
                    |> Maybe.map .timeSignature
                    |> Expect.equal (Just { beats = 3, beatType = 4 })
        , test "taking the key signature at its first step" <|
            \_ ->
                firstCandidate (List.map (withFifths 1) fourMeasures)
                    |> Maybe.map .fifths
                    |> Expect.equal (Just 1)
        , test "working out the key from its notes" <|
            \_ ->
                firstCandidate fourMeasures
                    |> Maybe.map .key
                    |> Expect.equal (Just (KeyFinding.ofSteps (stepsOf fourMeasures)))
        , test "counting the most notes the right hand strikes together" <|
            \_ ->
                firstCandidate (List.repeat 4 thirds)
                    |> Maybe.map .maxNotesRight
                    |> Expect.equal (Just 2)
        , test "counting the most notes the left hand strikes together" <|
            \_ ->
                firstCandidate (List.repeat 4 thirds)
                    |> Maybe.map .maxNotesLeft
                    |> Expect.equal (Just 1)
        , test "counting a note the right hand still holds together with the notes struck under it" <|
            \_ ->
                firstCandidate (List.repeat 4 heldUnderMoving)
                    |> Maybe.map .maxNotesRight
                    |> Expect.equal (Just 2)
        , test "counting notes tied in at its first step as struck, since the excerpt starts with them" <|
            \_ ->
                Analysis.analyse (\_ -> []) "piece-1" (measuresOf (List.repeat 4 thirds)) (tiedIntoEveryMeasure (stepsOf (List.repeat 4 thirds)))
                    |> .candidates
                    |> List.head
                    |> Maybe.map .maxNotesRight
                    |> Expect.equal (Just 2)
        , test "counting the leger lines of the right hand's note furthest from its staff" <|
            \_ ->
                firstCandidate (List.repeat 4 high)
                    |> Maybe.andThen .rightHand
                    |> Maybe.map .legerLines
                    |> Expect.equal (Just 2)
        , test "noting the left hand in its usual clef when every step has the lower staff in bass clef" <|
            \_ ->
                firstCandidate fourMeasures
                    |> Maybe.andThen .leftHand
                    |> Maybe.map .isInUsualClef
                    |> Expect.equal (Just True)
        , test "noting the left hand out of its usual clef when a step has the lower staff in treble clef" <|
            \_ ->
                Analysis.analyse (\_ -> []) "piece-1" (measuresOf fourMeasures) (List.indexedMap lowerTrebleAtSecond (stepsOf fourMeasures))
                    |> .candidates
                    |> List.head
                    |> Maybe.andThen .leftHand
                    |> Maybe.map .isInUsualClef
                    |> Expect.equal (Just False)
        , test "taking the tempo at its first step" <|
            \_ ->
                firstCandidate fourMeasures
                    |> Maybe.map .tempoBpm
                    |> Expect.equal (Just 120)
        ]


fitTests : Test
fitTests =
    describe "fit"
        [ test "counts the candidate's measures" <|
            \_ ->
                firstCandidate fourMeasures
                    |> Maybe.map (Analysis.fit >> .measures)
                    |> Expect.equal (Just 4)
        , test "takes the mode from the key worked out" <|
            \_ ->
                firstCandidate fourMeasures
                    |> Maybe.map (\candidate -> Analysis.fit { candidate | key = Just (Key.fromSignature Minor 0) })
                    |> Maybe.map .mode
                    |> Expect.equal (Just (Just Minor))
        , test "takes the most notes struck together by either hand" <|
            \_ ->
                firstCandidate (List.repeat 4 thirds)
                    |> Maybe.map (Analysis.fit >> .maxNotesPerHand)
                    |> Expect.equal (Just 2)
        ]


currentTests : Test
currentTests =
    describe "isCurrent"
        [ test "is true for an analysis made by the current version" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> Analysis.isCurrent
                    |> Expect.equal True
        , test "is false for an analysis made by another version" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> (\analysis -> { analysis | analyserVersion = Analysis.version - 1 })
                    |> Analysis.isCurrent
                    |> Expect.equal False
        ]


codecTests : Test
codecTests =
    describe "codec"
        [ test "round-trips an analysis" <|
            \_ ->
                analysed (\_ -> [ "fixed" ]) fourMeasures
                    |> roundTrip Analysis.encode Analysis.decoder
                    |> Expect.equal (Ok (analysed (\_ -> [ "fixed" ]) fourMeasures))
        , test "round-trips a candidate with a key" <|
            \_ ->
                analysed (\_ -> []) fourMeasures
                    |> withKey
                    |> roundTrip Analysis.encode Analysis.decoder
                    |> Expect.equal (Ok (withKey (analysed (\_ -> []) fourMeasures)))
        , test "round-trips an analysis with variants" <|
            \_ ->
                analysed (\_ -> [ "fixed" ]) leftHandTriads
                    |> roundTrip Analysis.encode Analysis.decoder
                    |> Expect.equal (Ok (analysed (\_ -> [ "fixed" ]) leftHandTriads))
        , test "decodes a first-version analysis as not current" <|
            \_ ->
                Decode.decodeValue Analysis.decoder firstVersionAnalysis
                    |> Result.map Analysis.isCurrent
                    |> Expect.equal (Ok False)
        , test "decodes a second-version analysis as not current" <|
            \_ ->
                Decode.decodeValue Analysis.decoder secondVersionAnalysis
                    |> Result.map Analysis.isCurrent
                    |> Expect.equal (Ok False)
        , test "round-trips a segment whose hands do not play" <|
            \_ ->
                { silentSegment | rightRange = Nothing, leftRange = Nothing }
                    |> roundTrip Segment.encode Segment.decoder
                    |> Expect.equal (Ok { silentSegment | rightRange = Nothing, leftRange = Nothing })
        , test "round-trips a segment with ranges" <|
            \_ ->
                { silentSegment | rightRange = Just ( 60, 72 ), leftRange = Just ( 40, 55 ) }
                    |> roundTrip Segment.encode Segment.decoder
                    |> Expect.equal (Ok { silentSegment | rightRange = Just ( 60, 72 ), leftRange = Just ( 40, 55 ) })
        ]


withKey : Analysis -> Analysis
withKey analysis =
    { analysis | candidates = List.map (\candidate -> { candidate | key = Just (Key.fromSignature Major -2) }) analysis.candidates }


firstVersionAnalysis : Encode.Value
firstVersionAnalysis =
    Encode.object
        [ ( "pieceId", Encode.string "piece-1" )
        , ( "analyserVersion", Encode.int 1 )
        , ( "candidates", Encode.list identity [ Encode.object [ ( "segment", Segment.encode silentSegment ), ( "patternIds", Encode.list Encode.string [] ) ] ] )
        ]


{-| An analysis stored by the second version, which counted chord sizes for both hands together.
-}
secondVersionAnalysis : Encode.Value
secondVersionAnalysis =
    Encode.object
        [ ( "pieceId", Encode.string "piece-1" )
        , ( "analyserVersion", Encode.int 2 )
        , ( "candidates"
          , Encode.list identity
                [ Encode.object
                    [ ( "segment", Segment.encode silentSegment )
                    , ( "patternIds", Encode.list Encode.string [] )
                    , ( "timeSignature", Encode.object [ ( "beats", Encode.int 4 ), ( "beatType", Encode.int 4 ) ] )
                    , ( "fifths", Encode.int 0 )
                    , ( "key", Encode.null )
                    , ( "maxNotesPerHand", Encode.int 2 )
                    , ( "tempoBpm", Encode.int 100 )
                    ]
                ]
          )
        ]


firstCandidate : List Bar -> Maybe Analysis.Candidate
firstCandidate bars =
    List.head (analysed (\_ -> []) bars).candidates


roundTrip : (a -> Decode.Value) -> Decode.Decoder a -> a -> Result Decode.Error a
roundTrip encode decoder value =
    Decode.decodeValue decoder (encode value)


silentSegment : Segment
silentSegment =
    { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Nothing, leftRange = Nothing, longestLeap = 0, notesPerMeasure = 0, closure = 0.5, crossesSection = False, tiedIn = [], leadsOn = [] }


analysed : (List Step -> List String) -> List Bar -> Analysis
analysed detector bars =
    Analysis.analyse detector "piece-1" (measuresOf bars) (stepsOf bars)


{-| Marks the notes of each measure's first step as tied from the measure before.
-}
tiedIntoEveryMeasure : List Step -> List Step
tiedIntoEveryMeasure steps =
    List.map
        (\step ->
            if step.timestamp == step.measureStart then
                { step | notes = List.map (\note -> { note | tiedFromPrevious = True }) step.notes }

            else
                step
        )
        steps


{-| Puts the lower staff in treble clef at the second step.
-}
lowerTrebleAtSecond : Int -> Step -> Step
lowerTrebleAtSecond position step =
    if position == 1 then
        { step | clefs = { upper = Treble, lower = Treble } }

    else
        step


{-| Four measures of whole-note chords: two notes in the right hand over three in the left.
-}
leftHandTriads : List Bar
leftHandTriads =
    List.repeat 4 (chords [ ( ( 0, 4 ), [ 64, 72 ], [ 48, 52, 55 ] ) ])


{-| The number of notes in the steps, as the only pattern id.
-}
noteCounts : List Step -> List String
noteCounts steps =
    [ String.fromInt (List.length (List.concatMap .notes steps)) ]


{-| A detector that names the hands whose notes it is given.
-}
handsPlaying : List Step -> List String
handsPlaying steps =
    [ ( RightHand, "right" ), ( LeftHand, "left" ) ]
        |> List.filter (\( hand, _ ) -> List.any (\step -> List.any (\note -> note.hand == hand) step.notes) steps)
        |> List.map Tuple.second


fourMeasures : List Bar
fourMeasures =
    List.repeat 4 running


running : Bar
running =
    chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 65 ], [ 48 ] ) ]


waltz : Bar
waltz =
    chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ) ]


{-| A whole-note C in the right hand, with a second voice moving in quarter notes from the second beat.
-}
heldUnderMoving : Bar
heldUnderMoving =
    chords [ ( ( 0, 4 ), [ 72 ], [ 48 ] ), ( ( 1, 1 ), [ 64 ], [] ), ( ( 2, 1 ), [ 65 ], [] ), ( ( 3, 1 ), [ 67 ], [] ) ]


{-| A measure that climbs to the C two leger lines above the treble staff.
-}
high : Bar
high =
    chords [ ( ( 0, 1 ), [ 79 ], [ 48 ] ), ( ( 1, 1 ), [ 81 ], [ 48 ] ), ( ( 2, 1 ), [ 84 ], [ 48 ] ), ( ( 3, 1 ), [ 81 ], [ 48 ] ) ]


thirds : Bar
thirds =
    chords [ ( ( 0, 1 ), [ 64, 67 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 65 ], [ 48 ] ) ]
