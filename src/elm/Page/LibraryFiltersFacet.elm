module Page.LibraryFiltersFacet exposing (commonComposers, facetChips, facetExtras)

{-| A facet's chips and the options under them, as wide screens and phones both show them.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Facets exposing (Counts, Facet(..), Selection)
import Page.ComposerPicker as ComposerPicker
import Page.LibraryFilterChip as Chip exposing (Chip(..))
import Page.LibraryFiltersModel exposing (Msg(..), Options)
import Ui.Aria as Aria


{-| The number of composers shown as chips before the A–Z list.
-}
commonComposers : Int
commonComposers =
    7


{-| A facet's chips with their counts. The composer chips are the most common composers, with a selected composer outside them at the end.
-}
facetChips : Options -> Selection -> Facet -> List (Html Msg)
facetChips options selection facet =
    if facet == ComposerFacet then
        let
            common =
                ComposerPicker.common commonComposers selection.composer options.counts.composers
        in
        List.map2 (\( composer, count ) name -> chipButton selection (ComposerChip composer) name (Just count))
            common
            (Chip.composerLabels (List.map Tuple.first common))

    else
        chipsOf facet options.counts |> List.map (\( chip, count ) -> chipButton selection chip (Chip.label chip) count)


{-| A chip that selects in place. A chip that would leave nothing is dimmed and cannot be pressed, unless it is selected. "All" has no count.
-}
chipButton : Selection -> Chip -> String -> Maybe Int -> Html Msg
chipButton selection chip name count =
    let
        isSelected =
            Chip.isChosen chip selection

        attributes =
            [ Attr.type_ "button"
            , Attr.class "filter-chip"
            , Aria.pressed isSelected
            , Attr.disabled (count == Just 0 && not isSelected)
            , Events.onClick (ChipPressed chip)
            ]
    in
    case count of
        Just number ->
            Html.button (Attr.attribute "aria-label" (Chip.accessibleName name number) :: attributes)
                [ Html.text name, Html.span [ Attr.class "filter-count" ] [ Html.text (Chip.thousands number) ] ]

        Nothing ->
            Html.button attributes [ Html.text name ]


chipsOf : Facet -> Counts -> List ( Chip, Maybe Int )
chipsOf facet counts =
    case facet of
        SourceFacet ->
            List.map
                (\( source, count ) ->
                    ( SourceChip source
                    , if source == Nothing then
                        Nothing

                      else
                        Just count
                    )
                )
                counts.sources

        GradeFacet ->
            List.map (\( grade, count ) -> ( GradeChip grade, Just count )) counts.grades

        PeriodFacet ->
            List.map (\( period, count ) -> ( PeriodChip period, Just count )) counts.periods

        GenreFacet ->
            List.map (\( genre, count ) -> ( GenreChip genre, Just count )) counts.genres

        ComposerFacet ->
            []


{-| What sits under a facet's chips: for the grade, the option to leave out pieces with harder passages and the note about pieces whose grade is not known.
-}
facetExtras : Options -> Selection -> Facet -> List (Html Msg)
facetExtras options selection facet =
    if facet == GradeFacet then
        [ harderPassagesCheckbox selection, unknownGradeNote options.hiddenForUnknownGrade ]

    else
        []


harderPassagesCheckbox : Selection -> Html Msg
harderPassagesCheckbox selection =
    if selection.grade == Nothing then
        Html.text ""

    else
        Html.label [ Attr.class "checkbox filter-option" ]
            [ Html.input [ Attr.type_ "checkbox", Attr.checked selection.leaveOutHarderPassages, Events.onCheck HarderPassagesChecked ] []
            , Html.text "Leave out pieces with harder passages"
            ]


unknownGradeNote : Int -> Html Msg
unknownGradeNote hidden =
    if hidden == 0 then
        Html.text ""

    else
        Html.p [ Attr.class "filter-note", Attr.attribute "role" "status" ]
            [ Html.text
                (if hidden == 1 then
                    "1 of your own pieces is not shown because its grade has not been worked out yet."

                 else
                    Chip.thousands hidden ++ " of your own pieces are not shown because their grade has not been worked out yet."
                )
            ]
