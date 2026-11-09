module Page.CollectionList exposing (view)

{-| The built-in collections as the library lists them, each with its number of pieces and how many of them have been practiced.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Collection as Collection exposing (Collection)
import Library.Piece exposing (Piece)
import Page.PieceRow as PieceRow
import Set exposing (Set)


{-| Lists the collections, counting only the pieces among the given built-in ones and leaving out collections with none of them.
-}
view : PieceRow.Lookups -> List Collection -> List Piece -> Html msg
view found collections builtIns =
    let
        present =
            Set.fromList (List.map .id builtIns)

        shown =
            List.filter (\collection -> Collection.countAmong present collection > 0) collections
    in
    if List.isEmpty shown then
        Html.text ""

    else
        Html.section [ Attr.class "collections", Attr.attribute "aria-labelledby" "collections-heading" ]
            [ Html.h2 [ Attr.id "collections-heading" ] [ Html.text "Collections" ]
            , Html.p [ Attr.class "built-in-note" ] [ Html.text "Public-domain pieces that come with the app, from first pieces for beginners to advanced repertoire." ]
            , Html.ul [ Attr.class "collection-list" ] (List.map (item present (Set.fromList (Dict.keys found.attempts))) shown)
            ]


item : Set String -> Set String -> Collection -> Html msg
item present practiced collection =
    Html.li []
        [ Html.a [ Attr.class "collection-link", Attr.href ("/collection/" ++ collection.id) ]
            [ Html.span [ Attr.class "collection-title" ] [ Html.text collection.title ]
            , Html.span [ Attr.class "collection-counts" ]
                [ Html.text (pieceCount (Collection.countAmong present collection) ++ " · " ++ String.fromInt (Collection.countAmong practiced collection) ++ " practiced") ]
            ]
        ]


pieceCount : Int -> String
pieceCount count =
    if count == 1 then
        "1 piece"

    else
        String.fromInt count ++ " pieces"
