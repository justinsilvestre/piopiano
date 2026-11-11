module SightReading.SegmentTest exposing (suite)

import Expect
import Json.Decode as Decode
import MeasureFixtures exposing (Bar, asPickup, bar, chords, measuresOf, stepsOf, withBarline, withFifths, withRepeatEnd, withRepeatStart, withTime)
import Score.Hand exposing (Hand(..))
import Score.Measure exposing (Barline(..))
import Score.Step exposing (Step)
import SightReading.Segment as Segment exposing (Segment)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Segment.candidates"
        [ startTests
        , endTests
        , closureTests
        , restrictionTests
        , measurementTests
        , tiedInTests
        , sectionTests
        , edgeTests
        , test "cuts a twelve-measure piece into the expected four- and eight-measure candidates" <|
            \_ ->
                spans [ 4, 8 ] twelveMeasures
                    |> Expect.equal [ ( 0, 3 ), ( 0, 7 ), ( 4, 7 ), ( 4, 11 ), ( 6, 9 ), ( 8, 11 ) ]
        ]


startTests : Test
startTests =
    describe "starts a candidate"
        [ test "at the first measure" <|
            \_ ->
                spans [ 4 ] (List.repeat 4 running)
                    |> Expect.equal [ ( 0, 3 ) ]
        , test "after a double bar" <|
            \_ ->
                spans [ 4 ] (replaceAt 1 (withBarline Double running) (List.repeat 6 running))
                    |> Expect.equal [ ( 0, 3 ), ( 2, 5 ) ]
        , test "after the end of a repeat" <|
            \_ ->
                spans [ 4 ] (replaceAt 1 (withRepeatEnd running) (List.repeat 6 running))
                    |> Expect.equal [ ( 0, 3 ), ( 2, 5 ) ]
        , test "at the start of a repeat" <|
            \_ ->
                spans [ 4 ] (replaceAt 2 (withRepeatStart running) (List.repeat 6 running))
                    |> Expect.equal [ ( 0, 3 ), ( 2, 5 ) ]
        , test "after long notes in both hands" <|
            \_ ->
                spans [ 4 ] (replaceAt 1 held (List.repeat 6 running))
                    |> Expect.equal [ ( 0, 3 ), ( 2, 5 ) ]
        , test "at a change of key signature" <|
            \_ ->
                spans [ 2 ] (List.repeat 2 running ++ List.repeat 4 (withFifths 1 running))
                    |> List.member ( 0, 1 )
                    |> Expect.equal True
        , test "on a four-measure grid when nothing else offers" <|
            \_ ->
                spans [ 4 ] (List.repeat 9 running)
                    |> Expect.equal [ ( 0, 3 ), ( 4, 7 ) ]
        , test "at a pickup measure, which does not count towards the length" <|
            \_ ->
                spans [ 4 ] (pickup :: List.repeat 4 running)
                    |> Expect.equal [ ( 0, 4 ) ]
        , test "that marks its pickup measure" <|
            \_ ->
                candidatesOf [ 4 ] (pickup :: List.repeat 4 running)
                    |> List.map .hasPickup
                    |> Expect.equal [ True ]
        ]


endTests : Test
endTests =
    describe "ends a candidate"
        [ test "only where its last measure closes" <|
            \_ ->
                spans [ 3 ] (List.repeat 5 running)
                    |> Expect.equal []
        , test "before a change of time signature" <|
            \_ ->
                spans [ 2 ] (List.repeat 2 running ++ List.repeat 4 threeFour)
                    |> Expect.equal [ ( 0, 1 ), ( 2, 3 ), ( 4, 5 ) ]
        , test "after each of the allowed lengths" <|
            \_ ->
                spans [ 8, 4 ] (List.repeat 8 running)
                    |> Expect.equal [ ( 0, 3 ), ( 0, 7 ), ( 4, 7 ) ]
        ]


closureTests : Test
closureTests =
    describe "rates closure"
        [ test "higher at the end of the piece than on the grid" <|
            \_ ->
                candidatesOf [ 4 ] (List.repeat 8 running)
                    |> List.map .closure
                    |> isIncreasing
                    |> Expect.equal True
        , test "higher for long notes at the end than for the grid alone" <|
            \_ ->
                closureOfFirst (replaceAt 3 held (List.repeat 8 running))
                    |> Expect.greaterThan (closureOfFirst (List.repeat 8 running))
        , test "higher when the lower hand ends on the tonic" <|
            \_ ->
                closureOfFirst (cadenceEndingOn 48)
                    |> Expect.greaterThan (closureOfFirst (cadenceEndingOn 50))
        ]


restrictionTests : Test
restrictionTests =
    describe "leaves out a candidate"
        [ test "that crosses a change of time signature" <|
            \_ ->
                spans [ 4 ] (List.repeat 2 running ++ List.repeat 4 threeFour)
                    |> Expect.equal [ ( 2, 5 ) ]
        , test "that crosses a change of key signature" <|
            \_ ->
                spans [ 4 ] (List.repeat 2 running ++ List.repeat 4 (withFifths 1 running))
                    |> Expect.equal [ ( 2, 5 ) ]
        , test "with a measure in which neither hand plays" <|
            \_ ->
                spans [ 4 ] (replaceAt 1 (bar []) (List.repeat 4 running))
                    |> Expect.equal []
        ]


measurementTests : Test
measurementTests =
    describe "measures"
        [ test "the range of the right hand" <|
            \_ ->
                firstOf leapingPiece
                    |> Maybe.andThen .rightRange
                    |> Expect.equal (Just ( 60, 72 ))
        , test "the range of the left hand" <|
            \_ ->
                firstOf leapingPiece
                    |> Maybe.andThen .leftRange
                    |> Expect.equal (Just ( 41, 48 ))
        , test "the longest leap within one hand" <|
            \_ ->
                firstOf leapingPiece
                    |> Maybe.map .longestLeap
                    |> Expect.equal (Just 12)
        , test "the notes struck per measure" <|
            \_ ->
                firstOf leapingPiece
                    |> Maybe.map .notesPerMeasure
                    |> Expect.equal (Just 8)
        , test "each written measure once when repeats play it again" <|
            \_ ->
                Segment.candidates [ 4 ] (measuresOf leapingPiece) (stepsOf leapingPiece ++ stepsOf leapingPiece)
                    |> List.head
                    |> Maybe.map .notesPerMeasure
                    |> Expect.equal (Just 8)
        ]


tiedInTests : Test
tiedInTests =
    describe "of a candidate that opens on a low note tied in from the measure before"
        [ test "measures the longest leap with the tied note struck, as an excerpt plays it" <|
            \_ ->
                tiedInCandidate
                    |> Maybe.map .longestLeap
                    |> Expect.equal (Just 24)
        , test "measures the longest leap as written with the tied note held" <|
            \_ ->
                tiedInCandidate
                    |> Maybe.map (.asWritten >> .longestLeap)
                    |> Expect.equal (Just 2)
        , test "measures the notes per measure with the tied note struck" <|
            \_ ->
                tiedInCandidate
                    |> Maybe.map .notesPerMeasure
                    |> Expect.equal (Just 8)
        , test "measures the notes per measure as written with the tied note held" <|
            \_ ->
                tiedInCandidate
                    |> Maybe.map (.asWritten >> .notesPerMeasure)
                    |> Expect.equal (Just 7.75)
        , test "keeps the measurements as written when encoded and decoded" <|
            \_ ->
                tiedInCandidate
                    |> Maybe.map (Segment.encode >> Decode.decodeValue Segment.decoder >> Result.map .asWritten)
                    |> Expect.equal (Maybe.map (.asWritten >> Ok) tiedInCandidate)
        , test "but measures a candidate that opens on struck notes the same either way" <|
            \_ ->
                firstOf leapingPiece
                    |> Maybe.map (\segment -> segment.asWritten == { longestLeap = segment.longestLeap, notesPerMeasure = segment.notesPerMeasure })
                    |> Expect.equal (Just True)
        ]


{-| The candidate from the fifth measure of a piece whose fourth measure holds a low C into the fifth, under a melody far above it.
-}
tiedInCandidate : Maybe Segment
tiedInCandidate =
    let
        bars =
            List.repeat 3 running ++ [ chords [ ( ( 0, 4 ), [ 72 ], [ 24 ] ) ] ] ++ [ openingOnLowC ] ++ List.repeat 3 running
    in
    Segment.candidates [ 4 ] (measuresOf bars) (tieLeftHandInto 4 (stepsOf bars))
        |> List.filter (\segment -> segment.firstMeasure == 4)
        |> List.head


openingOnLowC : Bar
openingOnLowC =
    chords [ ( ( 0, 1 ), [ 64 ], [ 24 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 65 ], [ 48 ] ) ]


{-| Marks the left hand's notes at the first step of the measure at a position as tied from the measure before.
-}
tieLeftHandInto : Int -> List Step -> List Step
tieLeftHandInto position =
    List.map
        (\step ->
            if step.measureIndex == position && step.timestamp == step.measureStart then
                { step | notes = List.map (\note -> { note | tiedFromPrevious = note.hand == LeftHand }) step.notes }

            else
                step
        )


running : Bar
running =
    chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 65 ], [ 48 ] ) ]


held : Bar
held =
    chords [ ( ( 0, 2 ), [ 64 ], [ 48 ] ), ( ( 2, 2 ), [ 60 ], [ 48 ] ) ]


pickup : Bar
pickup =
    asPickup 1 (bar [ ( 0, [ 60 ] ) ])


threeFour : Bar
threeFour =
    withTime 3 4 (chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ) ])


leapingPiece : List Bar
leapingPiece =
    List.repeat 3 running ++ [ chords [ ( ( 0, 1 ), [ 60 ], [ 48 ] ), ( ( 1, 1 ), [ 72 ], [ 41 ] ), ( ( 2, 1 ), [ 67 ], [ 43 ] ), ( ( 3, 1 ), [ 64 ], [ 48 ] ) ] ]


{-| Four measures of C major ending on a whole note, with the given note in the left hand.
-}
cadenceEndingOn : Int -> List Bar
cadenceEndingOn lastBass =
    [ chords [ ( ( 0, 1 ), [ 60 ], [ 48 ] ), ( ( 1, 1 ), [ 64 ], [ 43 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 64 ], [ 43 ] ) ]
    , chords [ ( ( 0, 1 ), [ 65 ], [ 41 ] ), ( ( 1, 1 ), [ 69 ], [ 45 ] ), ( ( 2, 1 ), [ 72 ], [ 41 ] ), ( ( 3, 1 ), [ 69 ], [ 45 ] ) ]
    , chords [ ( ( 0, 1 ), [ 67 ], [ 43 ] ), ( ( 1, 1 ), [ 71 ], [ 47 ] ), ( ( 2, 1 ), [ 74 ], [ 43 ] ), ( ( 3, 1 ), [ 71 ], [ 47 ] ) ]
    , chords [ ( ( 0, 4 ), [ 72 ], [ lastBass ] ) ]
    ]


twelveMeasures : List Bar
twelveMeasures =
    List.repeat 3 running ++ [ held, running, withBarline Double running ] ++ List.repeat 3 running ++ [ held, running, running ]


candidatesOf : List Int -> List Bar -> List Segment
candidatesOf lengths bars =
    Segment.candidates lengths (measuresOf bars) (stepsOf bars)


spans : List Int -> List Bar -> List ( Int, Int )
spans lengths bars =
    candidatesOf lengths bars
        |> List.map (\segment -> ( segment.firstMeasure, segment.lastMeasure ))


firstOf : List Bar -> Maybe Segment
firstOf bars =
    List.head (candidatesOf [ 4 ] bars)


closureOfFirst : List Bar -> Float
closureOfFirst bars =
    firstOf bars
        |> Maybe.map .closure
        |> Maybe.withDefault -1


isIncreasing : List Float -> Bool
isIncreasing values =
    List.map2 (<) values (List.drop 1 values) |> List.all identity


replaceAt : Int -> Bar -> List Bar -> List Bar
replaceAt position replacement =
    List.indexedMap
        (\index given ->
            if index == position then
                replacement

            else
                given
        )


sectionTests : Test
sectionTests =
    describe "marks as crossing a section a candidate"
        [ test "that carries on past a double bar" <|
            \_ ->
                candidatesOf [ 8 ] (replaceAt 3 (withBarline Double running) (List.repeat 8 running))
                    |> List.map .crossesSection
                    |> Expect.equal [ True ]
        , test "that carries on past a repeat sign" <|
            \_ ->
                candidatesOf [ 8 ] (replaceAt 4 (withRepeatStart running) (List.repeat 8 running))
                    |> List.map .crossesSection
                    |> Expect.equal [ True ]
        , test "but not one that ends at a double bar" <|
            \_ ->
                candidatesOf [ 4 ] (replaceAt 3 (withBarline Double running) (List.repeat 8 running))
                    |> List.map .crossesSection
                    |> Expect.equal [ False, False ]
        , test "nor one whose pickup comes before a repeat sign" <|
            \_ ->
                candidatesOf [ 4 ] (pickup :: withRepeatStart running :: List.repeat 3 running)
                    |> List.map .crossesSection
                    |> Expect.equal [ False ]
        ]


edgeTests : Test
edgeTests =
    describe "marks the hands of a candidate"
        [ test "whose last note runs on into the next measure" <|
            \_ ->
                candidatesOf [ 4 ] (List.repeat 8 (bar [ ( 0, [ 60 ] ), ( 1, [ 62 ] ), ( 2, [ 64 ] ), ( 3, [ 62 ] ) ]))
                    |> List.head
                    |> Maybe.map .leadsOn
                    |> Expect.equal (Just [ RightHand ])
        , test "but none at the end of the piece" <|
            \_ ->
                candidatesOf [ 4 ] (List.repeat 4 running)
                    |> List.head
                    |> Maybe.map .leadsOn
                    |> Expect.equal (Just [])
        , test "and none whose first note is struck" <|
            \_ ->
                candidatesOf [ 4 ] (List.repeat 8 running)
                    |> List.head
                    |> Maybe.map .tiedIn
                    |> Expect.equal (Just [])
        ]
