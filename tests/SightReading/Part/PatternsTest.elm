module SightReading.Part.PatternsTest exposing (suite)

import Expect
import SightReading.Part.Patterns as Patterns
import SightReading.Pattern as Pattern exposing (Detector(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Part.Patterns.wholeExcerptIds"
        [ test "lists every pattern found by looking at an excerpt as a whole, in catalog order" <|
            \_ ->
                Pattern.catalog
                    |> List.filter (\pattern -> isWholeExcerpt (Pattern.detectorFor pattern.id))
                    |> List.map .id
                    |> Expect.equal Patterns.wholeExcerptIds
        ]


isWholeExcerpt : Detector -> Bool
isWholeExcerpt detector =
    case detector of
        Notes _ ->
            True

        _ ->
            False
