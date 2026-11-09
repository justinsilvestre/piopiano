module Page.PieceFinder exposing (Msg, Options, moreButton, update, view)

{-| The search field, filters, and order shared by the library and the collection pages.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Composer as Composer
import Library.Finder as Finder exposing (Criteria, Order(..))
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import SightReading.Level as Level
import SightReading.PieceLevel as PieceLevel exposing (PieceLevel(..))
import Ui.Choice as Choice


type Msg
    = SearchChanged String
    | GenreChosen (Maybe Genre)
    | PeriodChosen (Maybe Period)
    | ComposerChosen (Maybe String)
    | LevelChosen (Maybe PieceLevel)
    | OrderChosen Order
    | ClearPressed
    | MorePressed


{-| What the controls offer: the orders to choose from, every composer with their number of pieces, and how many of the user's own pieces a chosen level hides because their level is not known.
-}
type alias Options =
    { orders : List Order
    , composers : List ( String, Int )
    , hiddenForUnknownLevel : Int
    }


{-| Applies a change. A change to the search, filters, or order shows the first matching pieces again.
-}
update : Msg -> Criteria -> Criteria
update msg criteria =
    case msg of
        MorePressed ->
            Finder.showMore criteria

        _ ->
            change msg { criteria | shownCount = Finder.pageSize }


change : Msg -> Criteria -> Criteria
change msg criteria =
    case msg of
        SearchChanged search ->
            { criteria | search = search }

        GenreChosen genre ->
            { criteria | genre = genre }

        PeriodChosen period ->
            { criteria | period = period }

        ComposerChosen composer ->
            { criteria | composer = composer }

        LevelChosen level ->
            { criteria | level = level }

        OrderChosen order ->
            Finder.setOrder order criteria

        ClearPressed ->
            Finder.clear criteria

        MorePressed ->
            criteria


view : Options -> Criteria -> Html Msg
view options criteria =
    Html.div [ Attr.class "piece-finder" ]
        [ Html.input
            [ Attr.class "search", Attr.type_ "search", Attr.placeholder "Search by title or composer", Attr.value criteria.search, Events.onInput SearchChanged, Attr.attribute "aria-label" "Search pieces" ]
            []
        , Html.div [ Attr.class "library-filters" ]
            [ Choice.view "Genre" (Genre.choices "All genres") criteria.genre GenreChosen
            , Choice.view "Period" (Period.choices "All periods") criteria.period PeriodChosen
            , Choice.view "Composer" (composerChoices options.composers) criteria.composer ComposerChosen
            , Choice.view "Level" levelChoices criteria.level LevelChosen
            , Choice.view "Order" (List.map (\order -> ( orderLabel order, Just order )) options.orders) (Just criteria.order) (Maybe.withDefault criteria.defaultOrder >> OrderChosen)
            , clearButton criteria
            ]
        , unknownLevelNote options.hiddenForUnknownLevel
        ]


composerChoices : List ( String, Int ) -> List ( String, Maybe String )
composerChoices composers =
    ( "All composers", Nothing ) :: List.map (\( composer, count ) -> ( Composer.listed composer ++ " (" ++ String.fromInt count ++ ")", Just composer )) composers


levelChoices : List ( String, Maybe PieceLevel )
levelChoices =
    ( "All levels", Nothing ) :: List.map (\level -> ( PieceLevel.label level, Just level )) (List.map AtLevel (List.range 1 Level.count) ++ [ BeyondLevels ])


orderLabel : Order -> String
orderLabel order =
    case order of
        SetOrder ->
            "Order of the set"

        RecentFirst ->
            "Recently opened"

        ByTitle ->
            "Title"

        ByComposer ->
            "Composer"


{-| Offers to show more of the matching pieces, given how many match, when not all of them are shown.
-}
moreButton : Int -> Criteria -> Html Msg
moreButton matching criteria =
    if matching > criteria.shownCount then
        Html.button [ Attr.class "button show-more", Events.onClick MorePressed ]
            [ Html.text ("Show more (" ++ String.fromInt (matching - criteria.shownCount) ++ " not shown)") ]

    else
        Html.text ""


clearButton : Criteria -> Html Msg
clearButton criteria =
    if Finder.isChanged criteria then
        Html.button [ Attr.class "button button-quiet", Events.onClick ClearPressed ] [ Html.text "Clear" ]

    else
        Html.text ""


unknownLevelNote : Int -> Html Msg
unknownLevelNote hidden =
    if hidden == 0 then
        Html.text ""

    else
        Html.p [ Attr.class "finder-note", Attr.attribute "role" "status" ]
            [ Html.text
                (if hidden == 1 then
                    "1 of your own pieces is not shown because its level has not been worked out yet."

                 else
                    String.fromInt hidden ++ " of your own pieces are not shown because their level has not been worked out yet."
                )
            ]
