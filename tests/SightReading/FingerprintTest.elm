module SightReading.FingerprintTest exposing (suite)

import Expect
import Fixtures exposing (note, step)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.Fingerprint as Fingerprint
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Fingerprint"
        [ describe "ofRun"
            [ test "gives the same number for the same music in another key" <|
                \_ ->
                    printOf [ 67, 69, 71, 72, 74, 72, 71, 69 ]
                        |> Expect.equal (printOf [ 60, 62, 64, 65, 67, 65, 64, 62 ])
            , test "gives another number for other music" <|
                \_ ->
                    printOf [ 60, 62, 64, 65, 67, 65, 64, 60 ]
                        |> Expect.notEqual (printOf [ 60, 62, 64, 65, 67, 65, 64, 62 ])
            , test "gives 0 for music with no notes" <|
                \_ ->
                    Fingerprint.ofRun [ Fingerprint.ofMeasure [] ]
                        |> Expect.equal 0
            ]
        , describe "measurePrint"
            [ test "gives numbers that differ only for the measure whose music differs" <|
                \_ ->
                    List.map2 (==) (measurePrintsOf [ 60, 62, 64, 65, 67, 65, 64, 62 ]) (measurePrintsOf [ 60, 62, 64, 65, 67, 65, 64, 60 ])
                        |> Expect.equal [ True, False ]
            ]
        ]


printOf : List Int -> Int
printOf midis =
    Fingerprint.ofRun (List.map Fingerprint.ofMeasure (measures midis))


measurePrintsOf : List Int -> List Int
measurePrintsOf midis =
    List.map (Fingerprint.ofMeasure >> Fingerprint.measurePrint (List.head midis |> Maybe.withDefault 0)) (measures midis)


{-| Quarter notes in the right hand, four to a measure.
-}
measures : List Int -> List (List Step)
measures midis =
    List.indexedMap (\position midi -> step position (toFloat position * 0.25) [ note RightHand midi ] |> (\each -> { each | measureStart = toFloat (position // 4) })) midis
        |> List.foldr
            (\each grouped ->
                case grouped of
                    (first :: rest) :: earlier ->
                        if first.measureStart == each.measureStart then
                            (each :: first :: rest) :: earlier

                        else
                            [ each ] :: grouped

                    _ ->
                        [ each ] :: grouped
            )
            []
