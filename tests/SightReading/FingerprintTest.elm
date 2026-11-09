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
        [ describe "ofMeasures"
            [ test "gives the same numbers for the same music in another key" <|
                \_ ->
                    Fingerprint.ofMeasures (quarters [ 67, 69, 71, 72, 74, 72, 71, 69 ])
                        |> Expect.equal (Fingerprint.ofMeasures (quarters [ 60, 62, 64, 65, 67, 65, 64, 62 ]))
            , test "gives numbers that differ only for the measure whose music differs" <|
                \_ ->
                    List.map2 (==) (Fingerprint.ofMeasures (quarters [ 60, 62, 64, 65, 67, 65, 64, 62 ])) (Fingerprint.ofMeasures (quarters [ 60, 62, 64, 65, 67, 65, 64, 60 ]))
                        |> Expect.equal [ True, False ]
            ]
        ]


quarters : List Int -> List Step
quarters midis =
    List.indexedMap (\position midi -> step position (toFloat position * 0.25) [ note RightHand midi ]) midis
