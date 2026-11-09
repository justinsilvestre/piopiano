module Library.Collection exposing (Collection, countAmong, decoder, membership, presentPieces)

{-| The groups the built-in pieces ship in: a published set, or single pieces gathered by composer or kind.
-}

import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import Set exposing (Set)


{-| `pieces` holds the ids of the collection's pieces in the order of the set.
-}
type alias Collection =
    { id : String
    , title : String
    , description : String
    , pieces : List String
    }


{-| The collection each built-in piece belongs to, by piece id.
-}
membership : List Collection -> Dict String Collection
membership collections =
    List.foldl
        (\collection byPiece -> List.foldl (\pieceId -> Dict.insert pieceId collection) byPiece collection.pieces)
        Dict.empty
        collections


{-| The pieces of a collection that are present, in the order of the set.
-}
presentPieces : Dict String piece -> Collection -> List piece
presentPieces piecesById collection =
    List.filterMap (\pieceId -> Dict.get pieceId piecesById) collection.pieces


{-| How many of a collection's pieces are among the given piece ids, such as those present or those practiced.
-}
countAmong : Set String -> Collection -> Int
countAmong pieceIds collection =
    List.length (List.filter (\pieceId -> Set.member pieceId pieceIds) collection.pieces)


decoder : Decoder Collection
decoder =
    Decode.map4 Collection
        (Decode.field "id" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.oneOf [ Decode.field "description" Decode.string, Decode.succeed "" ])
        (Decode.field "pieces" (Decode.list Decode.string))
