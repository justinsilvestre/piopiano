module Library.CollectionTest exposing (suite)

import Dict
import Expect
import Json.Decode as Decode
import Library.Collection as Collection exposing (Collection)
import Set
import Test exposing (Test, describe, test)


album : Collection
album =
    { id = "album", title = "Album", description = "Short pieces.", pieces = [ "melody", "song", "march" ] }


studies : Collection
studies =
    { id = "studies", title = "Studies", description = "Exercises.", pieces = [ "study" ] }


suite : Test
suite =
    describe "Library.Collection"
        [ describe "membership"
            [ test "finds the collection of a piece" <|
                \_ ->
                    Dict.get "song" (Collection.membership [ album, studies ])
                        |> Maybe.map .id
                        |> Expect.equal (Just "album")
            , test "finds no collection for a piece in none" <|
                \_ ->
                    Dict.get "own-piece" (Collection.membership [ album, studies ])
                        |> Expect.equal Nothing
            ]
        , describe "presentPieces"
            [ test "gives the pieces in the order of the set, leaving out those not present" <|
                \_ ->
                    Collection.presentPieces (Dict.fromList [ ( "march", 3 ), ( "melody", 1 ) ]) album
                        |> Expect.equal [ 1, 3 ]
            ]
        , describe "countAmong"
            [ test "counts the practiced pieces of a collection" <|
                \_ ->
                    Collection.countAmong (Set.fromList [ "song", "march", "study" ]) album
                        |> Expect.equal 2
            ]
        , describe "decoder"
            [ test "reads a collection without a description as having an empty one" <|
                \_ ->
                    Decode.decodeString Collection.decoder """{"id": "studies", "title": "Studies", "pieces": ["study"]}"""
                        |> Expect.equal (Ok { studies | description = "" })
            ]
        ]
