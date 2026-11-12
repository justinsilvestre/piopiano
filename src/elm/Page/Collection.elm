module Page.Collection exposing (Effect(..), Model, Msg, creditText, init, subscriptions, title, update, view)

{-| A built-in collection's page: its title, credit, grade range, progress, and description, then its pieces under the same chips and sort as the library.
The chips and sort live in the URL, so they arrive with the link from the library.
-}

import Dict exposing (Dict)
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Collection as Collection exposing (Collection)
import Library.Facets as Facets
import Library.Piece exposing (Piece)
import Library.Sort as Sort exposing (Credit(..))
import Page.LibraryCollectionCard as CollectionCard
import Page.LibraryFilters as LibraryFilters
import Page.LibraryPieceRow as PieceRow
import Page.LibrarySortMenu as SortMenu
import Progress.PieceProgress as PieceProgress
import Route exposing (LibraryQuery)
import Session exposing (Session)


{-| `id` names the collection shown. `paging` counts the pages of the list shown for the query it was made for; any other query starts again at one page.
-}
type alias Model =
    { id : String
    , filters : LibraryFilters.Model
    , sortMenuOpen : Bool
    , paging : { query : Maybe LibraryQuery, pages : Int }
    }


type Msg
    = QueryChosen LibraryQuery
    | FiltersMsg LibraryFilters.Msg
    | SortMenuToggled
    | SortMenuClosed
    | MorePressed LibraryQuery


{-| `Navigate` shows the collection with another query, as a new entry in the browser's history.
-}
type Effect
    = Navigate LibraryQuery


piecesPerPage : Int
piecesPerPage =
    50


init : String -> Model
init id =
    { id = id, filters = LibraryFilters.init, sortMenuOpen = False, paging = { query = Nothing, pages = 1 } }


{-| Updates the collection showing the given query.
-}
update : LibraryQuery -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update query msg model =
    case msg of
        QueryChosen chosen ->
            ( { model | sortMenuOpen = False }, Cmd.none, [ Navigate chosen ] )

        FiltersMsg filtersMsg ->
            let
                ( filters, chosen ) =
                    LibraryFilters.update filtersMsg query.selection model.filters
            in
            ( { model | filters = filters }
            , Cmd.none
            , chosen |> Maybe.map (\selection -> [ Navigate { query | selection = selection } ]) |> Maybe.withDefault []
            )

        SortMenuToggled ->
            ( { model | sortMenuOpen = not model.sortMenuOpen }, Cmd.none, [] )

        SortMenuClosed ->
            ( { model | sortMenuOpen = False }, Cmd.none, [] )

        MorePressed shownQuery ->
            ( { model | paging = { query = Just shownQuery, pages = pagesShown shownQuery model + 1 } }, Cmd.none, [] )


pagesShown : LibraryQuery -> Model -> Int
pagesShown query model =
    if model.paging.query == Just query then
        model.paging.pages

    else
        1


subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ LibraryFilters.subscriptions model.filters |> Sub.map FiltersMsg
        , SortMenu.subscriptions SortMenuClosed model.sortMenuOpen
        ]


{-| The title of the collection shown, if there is one by that id.
-}
title : Session -> Model -> Maybe String
title session model =
    find session model |> Maybe.map .title


find : Session -> Model -> Maybe Collection
find session model =
    List.filter (\collection -> collection.id == model.id) session.collections |> List.head


{-| `libraryPath` is where the link back to the library leads.
-}
view : Session -> String -> LibraryQuery -> Model -> Html Msg
view session libraryPath query model =
    case find session model of
        Just collection ->
            collectionPage session (backLink libraryPath) query model collection

        Nothing ->
            Html.main_ [ Attr.class "page" ]
                [ Html.h1 [] [ Html.text "Not found" ]
                , Html.a [ Attr.class "button", Attr.href libraryPath ] [ Html.text "Back to the Library" ]
                ]


backLink : String -> Html msg
backLink libraryPath =
    Html.a [ Attr.class "button button-quiet collection-back", Attr.href libraryPath ] [ Html.text "← Library" ]


collectionPage : Session -> Html Msg -> LibraryQuery -> Model -> Collection -> Html Msg
collectionPage session back query model collection =
    let
        grades =
            Session.pieceGrades session

        progress =
            PieceProgress.byPiece session.data.attempts

        sortLookups =
            Sort.lookups session.collections grades progress (Session.builtInPieces session)

        present =
            Collection.presentPieces sortLookups.piecesById collection

        index =
            Facets.index session.collections grades present

        matching =
            Facets.matching query.selection index

        found =
            PieceRow.context session grades progress

        sharedCredit =
            Sort.collections sortLookups Sort.SetOrder present |> List.head |> Maybe.andThen .sharedCredit
    in
    Html.main_ [ Attr.class "page page-collection" ]
        [ heading found back collection { sharedCredit = sharedCredit, present = present }
        , LibraryFilters.view
            { counts = Facets.counts query.selection index
            , summary = { pieces = List.length matching, collections = 0 }
            , hiddenForUnknownGrade = Facets.hiddenForUnknownGrade query.selection index
            , withSourceFacet = False
            }
            query.selection
            model.filters
            |> Html.map FiltersMsg
        , Html.div [ Attr.class "collection-toolbar" ]
            [ SortMenu.view
                { onToggle = SortMenuToggled, onChoose = \sort -> QueryChosen { query | sort = sort } }
                query.sort
                model.sortMenuOpen
            ]
        , if List.isEmpty matching && Facets.isNarrowed query.selection then
            noMatches query

          else
            pieceList found query model { collection = collection, sharedCredit = sharedCredit, sorted = Sort.pieces sortLookups query.sort matching }
        ]


heading : PieceRow.Context -> Html msg -> Collection -> { sharedCredit : Maybe Credit, present : List Piece } -> Html msg
heading found back collection { sharedCredit, present } =
    let
        tally =
            { total = List.length present
            , matching = List.length present
            , practiced = List.length (List.filter (\piece -> Dict.member piece.id found.progress) present)
            }

        gradeText =
            List.filterMap (\pieceId -> Dict.get pieceId found.grades |> Maybe.map .grade) collection.pieces
                |> CollectionCard.gradeRange
    in
    Html.header [ Attr.class "collection-header" ]
        [ back
        , Html.h1 [ Attr.class "collection-title" ] [ Html.text collection.title ]
        , case sharedCredit of
            Just credit ->
                Html.p [ Attr.class "collection-credit" ] [ Html.text (creditText credit) ]

            Nothing ->
                Html.text ""
        , Html.p [ Attr.class "collection-progress" ]
            [ Html.text (String.join " · " (List.filterMap identity [ gradeText, Just (CollectionCard.progressText False tally) ]))
            , CollectionCard.practicedBar False tally
            ]
        , if String.isEmpty collection.description then
            Html.text ""

          else
            Html.p [ Attr.class "collection-description" ] [ Html.text collection.description ]
        ]


{-| The composer or arranger every piece of a collection shares: "Schumann", or "arr. Bartók".
-}
creditText : Credit -> String
creditText credit =
    case credit of
        ComposedBy name ->
            name

        ArrangedBy name ->
            "arr. " ++ name


pieceList : PieceRow.Context -> LibraryQuery -> Model -> { collection : Collection, sharedCredit : Maybe Credit, sorted : List Piece } -> Html Msg
pieceList found query model { collection, sharedCredit, sorted } =
    let
        shown =
            piecesPerPage * pagesShown query model

        hidden =
            List.length sorted - shown

        positions =
            setPositions collection
    in
    Html.div [ Attr.class "library-list" ]
        [ Html.ul [ Attr.class "piece-rows", Attr.attribute "aria-label" ("Pieces in " ++ collection.title) ]
            (List.map
                (\piece ->
                    PieceRow.view found
                        { number = Dict.get piece.id positions
                        , withComposer = sharedCredit == Nothing
                        , withCollection = False
                        , actions = []
                        , notes = []
                        }
                        piece
                )
                (List.take shown sorted)
            )
        , if hidden > 0 then
            Html.button [ Attr.type_ "button", Attr.class "button library-list-more", Events.onClick (MorePressed query) ]
                [ Html.text ("Show more (" ++ String.fromInt hidden ++ " not shown)") ]

          else
            Html.text ""
        ]


setPositions : Collection -> Dict String Int
setPositions collection =
    Dict.fromList (List.indexedMap (\position pieceId -> ( pieceId, position + 1 )) collection.pieces)


noMatches : LibraryQuery -> Html Msg
noMatches query =
    Html.div [ Attr.class "collection-no-matches" ]
        [ Html.p [] [ Html.text "No pieces in this collection match." ]
        , Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick (QueryChosen { query | selection = Facets.none }) ]
            [ Html.text "Clear all" ]
        ]
