module Page.LibraryList exposing (view)

{-| The library's list, as collections, led by the user's own pieces, or as pieces, a page at a time.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Facets as Facets exposing (Source(..))
import Library.Piece as Piece exposing (Piece)
import Library.Sort as Sort
import Page.LibraryCollectionCard as CollectionCard
import Page.LibraryModel exposing (Msg(..), pagesShown)
import Page.LibraryRows as LibraryRows exposing (Rows)
import Route exposing (LibraryQuery, ListView(..))


collectionsPerPage : Int
collectionsPerPage =
    10


piecesPerPage : Int
piecesPerPage =
    50


previewCount : Int
previewCount =
    3


{-| Lists the matching pieces in the query's view and sort.
-}
view : Rows -> LibraryQuery -> Sort.Lookups -> List Piece -> Html Msg
view rows query sortLookups matching =
    case query.view of
        CollectionsView ->
            Html.div [ Attr.class "library-list" ]
                (yoursGroup rows query (Sort.pieces sortLookups query.sort (List.filter (not << Piece.isBuiltIn) matching))
                    :: collections rows query (Sort.collections sortLookups query.sort matching)
                )

        PiecesView ->
            pieces rows query (Sort.pieces sortLookups query.sort matching)


collections : Rows -> LibraryQuery -> List Sort.Group -> List (Html Msg)
collections rows query groups =
    let
        shown =
            collectionsPerPage * pagesShown query rows.model
    in
    List.map (CollectionCard.view rows.found query) (List.take shown groups)
        ++ [ moreButton query (List.length groups - shown) "Show more collections" ]


pieces : Rows -> LibraryQuery -> List Piece -> Html Msg
pieces rows query sorted =
    let
        shown =
            piecesPerPage * pagesShown query rows.model
    in
    Html.div [ Attr.class "library-list" ]
        [ if query.selection.source == Just Yours then
            Html.div [ Attr.class "library-list-add" ] [ addButton ]

          else
            Html.text ""
        , Html.ul [ Attr.class "piece-rows", Attr.attribute "aria-label" "Pieces" ]
            (List.map (LibraryRows.row rows True) (List.take shown sorted))
        , moreButton query (List.length sorted - shown) "Show more"
        ]


moreButton : LibraryQuery -> Int -> String -> Html Msg
moreButton query hidden label =
    if hidden > 0 then
        Html.button [ Attr.type_ "button", Attr.class "button library-list-more", Events.onClick (MorePressed query) ]
            [ Html.text (label ++ " (" ++ String.fromInt hidden ++ " not shown)") ]

    else
        Html.text ""


{-| The user's own pieces that match, as the first group. With no pieces of their own and nothing chosen, an invitation to add some.
-}
yoursGroup : Rows -> LibraryQuery -> List Piece -> Html Msg
yoursGroup rows query sorted =
    if query.selection.source == Just BuiltIn then
        Html.text ""

    else if List.isEmpty rows.session.data.pieces && not (Facets.isNarrowed query.selection) then
        yoursCard [] [ Html.p [ Attr.class "collection-card-description" ] [ Html.text invitation ] ]

    else if List.isEmpty sorted then
        Html.text ""

    else
        let
            narrowed =
                Facets.isNarrowed query.selection

            tally =
                { total = List.length rows.session.data.pieces
                , matching = List.length sorted
                , practiced = List.length (List.filter (\piece -> Dict.member piece.id rows.found.progress) sorted)
                }
        in
        yoursCard
            [ Html.text (CollectionCard.progressText narrowed tally), CollectionCard.practicedBar narrowed tally ]
            [ Html.ul [ Attr.class "piece-rows", Attr.attribute "aria-label" "Your pieces" ]
                (List.map (LibraryRows.row rows False) (List.take previewCount sorted))
            , if tally.matching > previewCount then
                Html.button [ Attr.type_ "button", Attr.class "collection-card-more", Events.onClick (QueryChosen (allYours query)) ]
                    [ Html.text ("Show all " ++ String.fromInt tally.matching) ]

              else
                Html.text ""
            ]


yoursCard : List (Html Msg) -> List (Html Msg) -> Html Msg
yoursCard progress body =
    Html.section [ Attr.class "collection-card collection-card-yours", Attr.attribute "aria-label" "Your pieces" ]
        (Html.div [ Attr.class "collection-card-heading" ]
            [ Html.h2 [ Attr.class "collection-card-title" ] [ Html.text "Your pieces" ]
            , Html.span [ Attr.class "collection-card-progress" ] progress
            , addButton
            ]
            :: body
        )


allYours : LibraryQuery -> LibraryQuery
allYours query =
    let
        selection =
            query.selection
    in
    { query | selection = { selection | source = Just Yours }, view = PiecesView }


addButton : Html Msg
addButton =
    Html.button [ Attr.type_ "button", Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add pieces" ]


invitation : String
invitation =
    "Add MusicXML files (.musicxml, .xml, or .mxl) from notation software, scanning apps, or sheet music shops. They stay on this device."
