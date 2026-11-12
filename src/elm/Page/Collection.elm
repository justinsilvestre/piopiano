module Page.Collection exposing (Model, Msg, init, title, update, view)

{-| A built-in collection: its title and description, and its pieces in the order of the set, with the same search, filters, and order as the library.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Collection as Collection exposing (Collection)
import Library.Composer as Composer
import Library.Finder as Finder exposing (Criteria, Order(..))
import Library.Piece exposing (Piece)
import Page.PieceFinder as PieceFinder
import Page.PieceRow as PieceRow
import Session exposing (Session)


{-| `id` names the collection shown, so that its search and filters are kept while the user stays with it.
-}
type alias Model =
    { id : String
    , finder : Criteria
    }


type Msg
    = FinderMsg PieceFinder.Msg


init : String -> Model
init id =
    { id = id, finder = Finder.initial SetOrder }


{-| The collection has no shared data to change, so its update returns no effects.
-}
update : Msg -> Model -> Model
update (FinderMsg finderMsg) model =
    { model | finder = PieceFinder.update finderMsg model.finder }


{-| The title of the collection shown, if there is one by that id.
-}
title : Session -> Model -> Maybe String
title session model =
    find session model |> Maybe.map .title


view : Session -> Model -> Html Msg
view session model =
    case find session model of
        Just collection ->
            collectionPage session model collection

        Nothing ->
            Html.main_ [ Attr.class "page" ]
                [ Html.h1 [] [ Html.text "Not found" ]
                , Html.a [ Attr.class "button", Attr.href "/" ] [ Html.text "Back to the library" ]
                ]


find : Session -> Model -> Maybe Collection
find session model =
    List.filter (\collection -> collection.id == model.id) session.collections |> List.head


collectionPage : Session -> Model -> Collection -> Html Msg
collectionPage session model collection =
    let
        found =
            PieceRow.lookups session

        pieces =
            Collection.presentPieces (Dict.fromList (List.map (\piece -> ( piece.id, piece )) (Session.builtInPieces session))) collection

        options =
            { orders = [ SetOrder, RecentFirst, ByTitle, ByComposer, ByGrade ]
            , composers = Composer.tally (List.map .composer pieces)
            , hiddenForUnknownGrade = 0
            }
    in
    Html.main_ [ Attr.class "page page-collection" ]
        [ Html.header [ Attr.class "page-header" ]
            [ Html.a [ Attr.class "button button-quiet", Attr.href "/library" ] [ Html.text "← Library" ]
            , Html.div [ Attr.class "collection-heading" ]
                [ Html.h1 [] [ Html.text collection.title ]
                , Html.p [ Attr.class "collection-description" ] [ Html.text collection.description ]
                ]
            ]
        , Html.map FinderMsg (PieceFinder.view options model.finder)
        , pieceList found model.finder (Finder.find found.grades model.finder pieces)
        ]


pieceList : PieceRow.Lookups -> Criteria -> List Piece -> Html Msg
pieceList found criteria pieces =
    if List.isEmpty pieces then
        Html.p [ Attr.class "empty-state" ] [ Html.text "No pieces match the search and filters." ]

    else
        Html.div []
            [ Html.ul [ Attr.class "piece-list", Attr.attribute "aria-label" "Pieces in this collection" ]
                (List.map (\piece -> Html.li [ Attr.class "piece-item" ] [ PieceRow.link found piece, PieceRow.progress found piece ]) (List.take criteria.shownCount pieces))
            , Html.map FinderMsg (PieceFinder.moreButton (List.length pieces) criteria)
            ]
