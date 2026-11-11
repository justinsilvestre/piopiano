module Scales.UnjudgedTest exposing (suite)

import Expect
import Scales.Level as Level
import Scales.Unjudged as Unjudged
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Scales.Unjudged.forLevel"
        [ test "lists fingering at every level" <|
            \_ ->
                Level.all
                    |> List.filter (\level -> not (List.any (.requirement >> String.contains "Fingering") (Unjudged.forLevel level)))
                    |> Expect.equal []
        , test "gives every requirement a reason" <|
            \_ ->
                List.concatMap Unjudged.forLevel Level.all
                    |> List.filter (.reason >> String.isEmpty)
                    |> Expect.equal []
        , test "lists only fingering at the Initial level" <|
            \_ ->
                Unjudged.forLevel 0
                    |> List.length
                    |> Expect.equal 1
        , test "lists staccato at Level 5" <|
            \_ ->
                Unjudged.forLevel 5
                    |> List.any (.requirement >> String.startsWith "Staccato")
                    |> Expect.equal True
        , test "lists legato or staccato at Level 6" <|
            \_ ->
                Unjudged.forLevel 6
                    |> List.any (.requirement >> String.startsWith "Legato or staccato")
                    |> Expect.equal True
        , test "lists the staccato scale in thirds at Level 7" <|
            \_ ->
                Unjudged.forLevel 7
                    |> List.any (.requirement >> String.contains "scale in thirds")
                    |> Expect.equal True
        , test "lists the staccato scale in sixths at Level 8" <|
            \_ ->
                Unjudged.forLevel 8
                    |> List.any (.requirement >> String.contains "scale in sixths")
                    |> Expect.equal True
        ]
