module Page.LibraryFiltersView exposing (view)

{-| The library's filter chips: a row of chips per facet on wide screens, and on phones a row of facet buttons that each open a bottom sheet.
Both layouts are rendered; the style sheet shows one of them by the width of the screen.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Facets as Facets exposing (Facet(..), Selection)
import Page.ComposerPicker as ComposerPicker
import Page.LibraryFilterChip as Chip
import Page.LibraryFiltersFacet exposing (commonComposers, facetChips, facetExtras)
import Page.LibraryFiltersModel exposing (Model, Msg(..), Options, Panel(..), composerListId)
import Page.LibraryFiltersSheet as Sheet
import Ui.Aria as Aria


view : Options -> Selection -> Model -> Html Msg
view options selection model =
    Html.div [ Attr.class "library-filters" ]
        [ Html.div [ Attr.class "filter-rows" ]
            (List.map (facetRow options selection model) (facets options)
                ++ [ clearAllRow options selection ]
            )
        , Sheet.bar (facets options) selection
        , case model.open of
            Just (Sheet facet) ->
                Sheet.view options selection model facet

            _ ->
                Html.text ""
        ]


facets : Options -> List Facet
facets options =
    if options.withSourceFacet then
        [ SourceFacet, GradeFacet, PeriodFacet, GenreFacet, ComposerFacet ]

    else
        [ GradeFacet, PeriodFacet, GenreFacet, ComposerFacet ]


facetRow : Options -> Selection -> Model -> Facet -> Html Msg
facetRow options selection model facet =
    Html.div [ Attr.class "filter-row", Attr.attribute "role" "group", Attr.attribute "aria-label" (Chip.facetName facet) ]
        [ Html.span [ Attr.class "filter-row-label", Attr.attribute "aria-hidden" "true" ] [ Html.text (Chip.facetName facet) ]
        , Html.div [ Attr.class "filter-row-body" ]
            (Html.div [ Attr.class "filter-chips" ] (facetChips options selection facet ++ composerList facet options selection model)
                :: facetExtras options selection facet
            )
        ]


composerList : Facet -> Options -> Selection -> Model -> List (Html Msg)
composerList facet options selection model =
    let
        composers =
            options.counts.composers
    in
    if facet /= ComposerFacet || List.length composers <= commonComposers then
        []

    else
        let
            isOpen =
                model.open == Just ComposerList
        in
        [ Html.div [ Attr.id composerListId, Attr.class "filter-popover-anchor" ]
            [ Html.button
                [ Attr.type_ "button"
                , Attr.class "filter-chip filter-chip-more"
                , Aria.expanded isOpen
                , Attr.attribute "aria-haspopup" "true"
                , Events.onClick ComposerListToggled
                ]
                [ Html.text ("All " ++ Chip.thousands (List.length composers) ++ " composers") ]
            , if isOpen then
                Html.div [ Attr.class "filter-popover", Attr.attribute "role" "dialog", Attr.attribute "aria-label" "All composers" ]
                    [ ComposerPicker.view { onSearch = ComposerSearchChanged, onChoose = ComposerPicked } model.composerSearch selection.composer composers ]

              else
                Html.text ""
            ]
        ]


clearAllRow : Options -> Selection -> Html Msg
clearAllRow options selection =
    if Facets.isNarrowed selection then
        Html.div [ Attr.class "filter-summary" ]
            [ Html.span [ Attr.attribute "role" "status" ] [ Html.text (Chip.summary options.summary) ]
            , Html.button [ Attr.type_ "button", Attr.class "button button-quiet", Events.onClick ClearAllPressed ] [ Html.text "Clear all" ]
            ]

    else
        Html.text ""
