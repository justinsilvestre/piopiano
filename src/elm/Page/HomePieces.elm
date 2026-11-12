module Page.HomePieces exposing (listMenuId, view)

{-| Home's list of the user's pieces, under a heading that is a menu choosing the list.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Library.HomeList as HomeList exposing (HomeList)
import Library.Piece exposing (Piece)
import Page.HomeCard as HomeCard
import Page.HomeMenu as HomeMenu
import Page.HomeModel exposing (Menu(..), Model, Msg(..))
import Page.OwnPieceRow exposing (Rows)
import Ui.ShowMore as ShowMore


perPage : Int
perPage =
    6


listMenuId : String
listMenuId =
    "home-list-menu"


{-| Shows the pieces of the list actually used, a page at a time.
-}
view : Rows -> Model -> { list : HomeList, pieces : List Piece } -> Html Msg
view rows model arranged =
    let
        shown =
            perPage * model.pages
    in
    Html.section [ Attr.class "home-pieces", Attr.attribute "aria-labelledby" listMenuId ]
        [ Html.h2 [ Attr.class "home-heading" ]
            [ HomeMenu.view { id = listMenuId, label = HomeList.label arranged.list, onToggle = MenuToggled ListMenu }
                (List.map (\list -> { label = HomeList.label list, isChosen = list == arranged.list, onChoose = ListChosen list }) HomeList.all)
                (model.openMenu == Just ListMenu)
            ]
        , Html.ul [ Attr.class "home-cards" ]
            (List.map (HomeCard.view rows arranged.list >> Html.map OwnMsg) (List.take shown arranged.pieces))
        , ShowMore.view MorePressed "pieces" { shown = shown, total = List.length arranged.pieces }
        ]
