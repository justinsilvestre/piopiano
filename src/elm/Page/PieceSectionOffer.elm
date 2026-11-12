module Page.PieceSectionOffer exposing (view)

{-| The offer to switch sections, shown at the measure the user tapped outside the section they are working on.
Pointing at an option, or tapping it once on a touch screen, draws its bounds on the score; choosing it selects it.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section
import Page.Piece as Piece exposing (Model, Msg(..), ScoreState(..), SectionOffer)
import Session exposing (Session)
import Ui.Pointer as Pointer


view : Session -> String -> Model -> Html Msg
view session currentName model =
    case ( model.sectionOffer, model.score ) of
        ( Just offer, Loaded info ) ->
            Html.div
                (Attr.class "popover section-offer"
                    :: Attr.id "section-offer"
                    :: Attr.attribute "role" "dialog"
                    :: Attr.attribute "aria-label" "Switch section"
                    :: placement offer
                )
                (Html.p [ Attr.class "section-offer-note" ] [ Html.text ("Measure " ++ String.fromInt offer.measure ++ " is outside " ++ currentName) ]
                    :: List.map (option offer) (options session offer.measure model ++ [ ( Nothing, "Whole piece", ( info.firstMeasure, info.lastMeasure ) ) ])
                )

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


option : SectionOffer -> ( Maybe String, String, ( Int, Int ) ) -> Html Msg
option offer ( sectionId, name, ( start, end ) ) =
    Html.button
        [ Attr.classList [ ( "menu-item", True ), ( "menu-item-current", offer.previewed == ( start, end ) ) ]
        , Pointer.onMouseEnter (OfferOptionPreviewed ( start, end ))
        , Events.onClick (OfferOptionTapped sectionId ( start, end ))
        ]
        [ Html.span [ Attr.class "menu-item-name" ] [ Html.text name ]
        , Html.span [ Attr.class "menu-item-note" ] [ Html.text (Section.rangeName start end) ]
        ]
