module Page.LibraryFiltersSheet exposing (bar, view)

{-| The filter chips on phones: a row of facet buttons that scrolls sideways, and the bottom sheet each one opens.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Library.Facets as Facets exposing (Facet(..), Selection)
import Page.ComposerPicker as ComposerPicker
import Page.LibraryFilterChip as Chip
import Page.LibraryFiltersFacet exposing (commonComposers, facetChips, facetExtras)
import Page.LibraryFiltersModel exposing (Model, Msg(..), Options)


{-| A button for each facet, then Clear all once anything is chosen.
-}
bar : List Facet -> Selection -> Html Msg
bar facets selection =
    Html.div [ Attr.class "filter-bar", Attr.attribute "role" "group", Attr.attribute "aria-label" "Filters" ]
        (List.map (facetButton selection) facets
            ++ [ if Facets.isNarrowed selection then
                    Html.button [ Attr.type_ "button", Attr.class "button button-quiet filter-bar-clear", Events.onClick ClearAllPressed ] [ Html.text "Clear all" ]

                 else
                    Html.text ""
               ]
        )


facetButton : Selection -> Facet -> Html Msg
facetButton selection facet =
    let
        name =
            Chip.facetLabel facet selection
    in
    if not (Chip.hasChoice facet selection) then
        Html.button [ Attr.type_ "button", Attr.class "filter-facet", Attr.attribute "aria-haspopup" "dialog", Events.onClick (SheetOpened facet) ]
            [ Html.text name
            , Html.span [ Attr.class "icon icon-chevron", Attr.attribute "aria-hidden" "true" ] []
            ]

    else
        Html.span [ Attr.class "filter-facet filter-facet-chosen" ]
            [ Html.button [ Attr.type_ "button", Attr.class "filter-facet-open", Attr.attribute "aria-haspopup" "dialog", Events.onClick (SheetOpened facet) ]
                [ Html.text name ]
            , Html.button
                [ Attr.type_ "button"
                , Attr.class "filter-facet-clear"
                , Attr.attribute "aria-label" ("Clear " ++ String.toLower (Chip.facetName facet))
                , Events.onClick (FacetCleared facet)
                ]
                [ Html.text "×" ]
            ]


{-| The bottom sheet for a facet, over a backdrop that closes it when tapped.
-}
view : Options -> Selection -> Model -> Facet -> Html Msg
view options selection model facet =
    Html.div [ Attr.class "filter-sheet-layer" ]
        [ Html.div [ Attr.class "filter-sheet-backdrop", Events.onClick Closed ] []
        , Html.div
            [ Attr.class "filter-sheet"
            , Attr.attribute "role" "dialog"
            , Attr.attribute "aria-modal" "true"
            , Attr.attribute "aria-labelledby" "filter-sheet-title"
            , Events.on "touchstart" (Decode.map SwipeStarted touchY)
            , Events.on "touchend" (Decode.map SwipeEnded touchY)
            ]
            ([ Html.div [ Attr.class "filter-sheet-grab", Attr.attribute "aria-hidden" "true" ] []
             , heading selection facet
             , Html.div [ Attr.class "filter-chips" ] (facetChips options selection facet)
             ]
                ++ facetExtras options selection facet
                ++ composerSearch options selection model facet
                ++ [ Html.button [ Attr.type_ "button", Attr.class "button button-primary filter-sheet-show", Events.onClick Closed ]
                        [ Html.text (Chip.showLabel options.summary.pieces) ]
                   ]
            )
        ]


touchY : Decode.Decoder Float
touchY =
    Decode.at [ "changedTouches", "0", "clientY" ] Decode.float


heading : Selection -> Facet -> Html Msg
heading selection facet =
    Html.div [ Attr.class "filter-sheet-heading" ]
        [ Html.h2 [ Attr.id "filter-sheet-title" ] [ Html.text (Chip.facetName facet) ]
        , if not (Chip.hasChoice facet selection) then
            Html.text ""

          else
            Html.button [ Attr.type_ "button", Attr.class "button button-quiet", Events.onClick (FacetCleared facet) ] [ Html.text "Clear" ]
        ]


composerSearch : Options -> Selection -> Model -> Facet -> List (Html Msg)
composerSearch options selection model facet =
    if facet == ComposerFacet && List.length options.counts.composers > commonComposers then
        [ ComposerPicker.view { onSearch = ComposerSearchChanged, onChoose = ComposerPicked } model.composerSearch selection.composer options.counts.composers ]

    else
        []
