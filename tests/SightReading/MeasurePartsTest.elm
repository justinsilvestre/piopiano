module SightReading.MeasurePartsTest exposing (suite)

import Array
import Expect
import List.Extra
import PartFixtures
import Score.Step exposing (Step)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.MeasureParts as MeasureParts exposing (MeasureParts)
import SightReading.Measured as Measured exposing (Measured)
import SightReading.Part as Part
import SightReading.TopVoice as TopVoice
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.MeasureParts.measured"
        [ test "measures a run carried on from a shorter one as it measures the run alone" <|
            \_ ->
                measuredFrom (partsOf PartFixtures.heldNotes) [ ( [], 1, 2 ), ( [], 1, 3 ) ]
                    |> List.Extra.last
                    |> Expect.equal (measuredFrom (partsOf PartFixtures.heldNotes) [ ( [], 1, 3 ) ] |> List.head)
        , test "measures the music as written with the first measure's tied notes counted as struck" <|
            \_ ->
                measuredFrom (partsOf PartFixtures.tiesAndLeaps) [ ( [], 1, 3 ) ]
                    |> List.head
                    |> Expect.equal (Just (Just (direct (List.drop 1 (measuresOf PartFixtures.tiesAndLeaps) |> List.take 3 |> untieFirst))))
        , test "measures music that an adaptation leaves the same as the music without it" <|
            \_ ->
                measuredFrom (partsOf PartFixtures.heldNotes) [ ( [ OrnamentsRemoved ], 0, 3 ) ]
                    |> Expect.equal (measuredFrom (partsOf PartFixtures.heldNotes) [ ( [], 0, 3 ) ])
        , test "follows the top line from the candidate's first measure" <|
            \_ ->
                measuredFrom (partsOf PartFixtures.heldNotes) [ ( [ TopVoiceOnly ], 1, 3 ) ]
                    |> List.head
                    |> Expect.equal (Just (Just (direct (topLine (List.drop 1 (measuresOf PartFixtures.heldNotes) |> List.take 3 |> untieFirst)))))
        ]


partsOf : List Step -> MeasureParts
partsOf steps =
    MeasureParts.init (Array.fromList (measuresOf steps))


measuresOf : List Step -> List (List Step)
measuresOf steps =
    List.Extra.groupWhile (\a b -> a.measureIndex == b.measureIndex) steps |> List.map (\( first, rest ) -> first :: rest)


{-| Measures the runs in turn, each as adaptations and its first and last positions.
-}
measuredFrom : MeasureParts -> List ( List Adaptation, Int, Int ) -> List (Maybe Measured)
measuredFrom measureParts runs =
    List.foldl
        (\( adaptations, first, last ) ( found, current ) ->
            let
                ( result, next ) =
                    MeasureParts.measured adaptations first last current
            in
            ( found ++ [ result ], next )
        )
        ( [], measureParts )
        runs
        |> Tuple.first


direct : List (List Step) -> Measured
direct measures =
    Measured.ofParts (List.filterMap Part.ofSteps measures)


untieFirst : List (List Step) -> List (List Step)
untieFirst measures =
    case measures of
        (first :: later) :: rest ->
            ({ first | notes = List.map (\note -> { note | tiedFromPrevious = False }) first.notes } :: later) :: rest

        _ ->
            measures


{-| The top line of the measures, followed from their start, measure by measure.
-}
topLine : List (List Step) -> List (List Step)
topLine measures =
    let
        line =
            TopVoice.steps (List.concat measures)
    in
    List.foldl (\steps ( done, rest ) -> ( done ++ [ List.take (List.length steps) rest ], List.drop (List.length steps) rest )) ( [], line ) measures
        |> Tuple.first
