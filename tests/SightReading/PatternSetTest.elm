module SightReading.PatternSetTest exposing (suite)

import Expect
import SightReading.Pattern as Pattern
import SightReading.PatternSet as PatternSet
import Test exposing (Test, describe, test)


firstId : String
firstId =
    Pattern.catalog |> List.head |> Maybe.map .id |> Maybe.withDefault ""


lastId : String
lastId =
    Pattern.catalog |> List.reverse |> List.head |> Maybe.map .id |> Maybe.withDefault ""


suite : Test
suite =
    describe "SightReading.PatternSet"
        [ test "holds every pattern of the catalog" <|
            \_ ->
                List.length Pattern.catalog
                    |> Expect.atMost PatternSet.capacity
        , test "gives back its ids in catalog order" <|
            \_ ->
                PatternSet.fromIds [ "time-4-4", "key-no-sharps-or-flats" ]
                    |> PatternSet.toIds
                    |> Expect.equal [ "key-no-sharps-or-flats", "time-4-4" ]
        , test "leaves out ids that are not in the catalog" <|
            \_ ->
                PatternSet.fromIds [ "no-such-pattern" ]
                    |> PatternSet.isEmpty
                    |> Expect.equal True
        , test "holds the last pattern of the catalog" <|
            \_ ->
                PatternSet.fromIds [ lastId ]
                    |> PatternSet.member lastId
                    |> Expect.equal True
        , test "finds a subset" <|
            \_ ->
                PatternSet.isSubsetOf (PatternSet.fromIds [ "time-4-4" ]) (PatternSet.fromIds [ "time-4-4", lastId ])
                    |> Expect.equal True
        , test "finds a set that is not a subset" <|
            \_ ->
                PatternSet.isSubsetOf (PatternSet.fromIds [ "time-4-4", lastId ]) (PatternSet.fromIds [ "time-4-4" ])
                    |> Expect.equal False
        , test "survives being stored as numbers" <|
            \_ ->
                let
                    set =
                        PatternSet.fromIds [ "time-4-4", lastId ]
                in
                PatternSet.fromWords (PatternSet.toWords set)
                    |> Expect.equal set
        , test "is stored as one number when it holds only the first pattern" <|
            \_ ->
                PatternSet.fromIds [ firstId ]
                    |> PatternSet.toWords
                    |> Expect.equal [ 1 ]
        ]
