module Scales.CheckTest exposing (suite)

import Expect
import Fuzz
import Random
import Scales.AttemptFixtures exposing (arpeggio, chromatic, scaleC, scaleD)
import Scales.Check as Check
import Scales.Item as Item exposing (Item)
import Scales.Kind as Kind
import Scales.Level as Level
import Scales.Requirements as Requirements
import Test exposing (Test, describe, fuzz, test)


items : List Item
items =
    [ scaleC, scaleD, arpeggio, chromatic ]


pickedFrom : Int -> List Item -> List Item
pickedFrom seedValue candidates =
    Check.choose (Random.initialSeed seedValue) candidates |> Tuple.first


kindIds : List Item -> List String
kindIds candidates =
    candidates |> List.concatMap Item.kinds |> List.map Kind.id


distinctCount : List String -> Int
distinctCount values =
    List.foldl
        (\value kept ->
            if List.member value kept then
                kept

            else
                value :: kept
        )
        []
        values
        |> List.length


suite : Test
suite =
    describe "Scales.Check.choose"
        [ fuzz Fuzz.int "picks items that cover every kind of the level" <|
            \seedValue ->
                kindIds (pickedFrom seedValue items) |> distinctCount |> Expect.equal (distinctCount (kindIds items))
        , fuzz Fuzz.int "picks no item whose kinds an earlier pick already covers" <|
            \seedValue ->
                List.length (pickedFrom seedValue items) |> Expect.atMost (distinctCount (kindIds items))
        , fuzz Fuzz.int "picks only items of the level" <|
            \seedValue ->
                pickedFrom seedValue items |> List.all (\item -> List.member item items) |> Expect.equal True
        , fuzz Fuzz.int "picks an item covering two kinds once for both" <|
            \seedValue ->
                List.length (pickedFrom seedValue [ chromatic ]) |> Expect.equal 1
        , test "picks the only item of a kind" <|
            \_ -> pickedFrom 1 [ arpeggio ] |> Expect.equal [ arpeggio ]
        , test "picks nothing from an empty level" <|
            \_ -> pickedFrom 1 [] |> Expect.equal []
        , test "gives the same picks for the same seed" <|
            \_ -> pickedFrom 7 items |> Expect.equal (pickedFrom 7 items)
        , describe "with the items of every level"
            [ fuzz Fuzz.int "picks items that cover every kind of the level" <|
                \seedValue ->
                    Level.all
                        |> List.filter (\level -> distinctCount (kindIds (pickedFrom seedValue (Requirements.forLevel level))) /= distinctCount (kindIds (Requirements.forLevel level)))
                        |> Expect.equal []
            , fuzz Fuzz.int "picks at most one item for each kind of the level" <|
                \seedValue ->
                    Level.all
                        |> List.filter (\level -> List.length (pickedFrom seedValue (Requirements.forLevel level)) > distinctCount (kindIds (Requirements.forLevel level)))
                        |> Expect.equal []
            ]
        ]
