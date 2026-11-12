module Page.PieceSectionOffer exposing (view)

{-| The offer to switch sections, shown at the measure the user tapped outside the section they are working on.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section
import Page.Piece as Piece exposing (Model, Msg(..), ScoreState(..), SectionOffer)
import Session exposing (Session)


view : Session -> Model -> Html Msg
view session model =
    case ( model.sectionOffer, model.score ) of
        ( Just offer, Loaded info ) ->
            Html.div
                (Attr.class "popover section-offer"
                    :: Attr.id "section-offer"
                    :: Attr.attribute "role" "dialog"
                    :: Attr.attribute "aria-label" "Switch section"
                    :: placement offer
                )
                (List.map option (options session offer.measure model ++ [ ( Nothing, "Whole piece", ( info.firstMeasure, info.lastMeasure ) ) ]))

        _ ->
            Html.text ""


placement : SectionOffer -> List (Html.Attribute msg)
placement offer =
    case offer.box of
        Just box ->
            [ Attr.style "left" (String.fromFloat box.left ++ "px")
            , Attr.style "top" (String.fromFloat (box.top + box.height) ++ "px")
            ]

        Nothing ->
            [ Attr.style "left" "0", Attr.style "top" "0" ]


options : Session -> Int -> Model -> List ( Maybe String, String, ( Int, Int ) )
options session measure model =
    Piece.offeredSections session measure model
        |> List.map (\section -> ( Just section.id, section.name, ( section.startMeasure, section.endMeasure ) ))


option : ( Maybe String, String, ( Int, Int ) ) -> Html Msg
option ( sectionId, name, ( start, end ) ) =
    Html.button
        [ Attr.class "menu-item"
        , Events.onClick (OfferedSectionChosen sectionId)
        ]
        [ Html.span [ Attr.class "menu-item-name" ] [ Html.text name ]
        , Html.span [ Attr.class "menu-item-note" ] [ Html.text (Section.rangeName start end) ]
        ]
