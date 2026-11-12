module Page.PieceSections exposing (bar, earnedMedals)

{-| The section bar, which names the selected section and opens the section menu: an outline of the piece's sections with their keys and scores.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section exposing (Section)
import Library.SectionOutline as SectionOutline
import Page.Piece as Piece exposing (Menu(..), Model, Msg(..), Origin(..), ScoreState(..), SuggestionList(..))
import Page.PieceKeys as PieceKeys
import Page.PieceSectionDetails as PieceSectionDetails
import Page.SectionSuggestions as SectionSuggestions exposing (Suggested)
import Progress.Attempt as Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score
import Score.Hand as Hand exposing (Hands(..))
import Score.Key as Key exposing (ChosenKey, Key)
import Session exposing (Session)
import Ui.Aria as Aria
import Ui.KeyLabel as KeyLabel
import Ui.Medal as Medal


{-| The bar above the score: the selected section or temporary range, Loop, and what to tap next while measures are being picked.
-}
bar : Session -> Model -> Html Msg
bar session model =
    Html.div [ Attr.class "section-bar" ]
        [ if model.origin == FromLibrary then
            sectionControl session model

          else
            Html.text ""
        , loopToggle model
        ]


sectionControl : Session -> Model -> Html Msg
sectionControl session model =
    Html.div [ Attr.class "menu-anchor section-control", Attr.id (Piece.menuElementId SectionMenu) ]
        (Html.button
            [ Attr.class "section-bar-button"
            , Aria.expanded (model.openMenu == SectionMenu)
            , Attr.attribute "aria-controls" "section-menu-popover"
            , Attr.attribute "aria-label" ("Section: " ++ currentName session model)
            , Attr.disabled (not (isLoaded model.score))
            , Events.onClick (MenuToggled SectionMenu)
            ]
            [ Html.span [ Attr.class "section-bar-heading" ]
                (Html.span [ Attr.class "section-bar-name" ] [ Html.text (currentName session model) ]
                    :: (Piece.activeRange session model
                            |> Maybe.map (\( start, end ) -> [ Html.span [ Attr.class "section-range" ] [ Html.text (rangeLabel start end) ] ])
                            |> Maybe.withDefault []
                       )
                )
            , Html.span [ Attr.class "outline-key" ] [ keyLabel model (Piece.activeKeySources session model) ]
            , case ( model.temporaryRange, Piece.activeSectionId model ) of
                ( Nothing, Just sectionId ) ->
                    medals session model sectionId

                _ ->
                    Html.span [ Attr.class "section-bar-temporary" ] [ Html.span [ Attr.class "tag" ] [ Html.text "Temporary" ] ]
            , Html.span [ Attr.class "icon icon-chevron", Attr.attribute "aria-hidden" "true" ] []
            ]
            :: temporaryActions model
            ++ [ if model.openMenu == SectionMenu then
                    menu session model

                 else
                    Html.text ""
               ]
        )


temporaryActions : Model -> List (Html Msg)
temporaryActions model =
    case model.temporaryRange of
        Just _ ->
            [ Html.button [ Attr.class "button button-small-quiet", Events.onClick SaveTemporaryPressed ] [ Html.text "Save" ]
            , Html.button [ Attr.class "button button-small-quiet", Events.onClick TemporaryRangeCleared ] [ Html.text "Clear" ]
            ]

        Nothing ->
            []


loopToggle : Model -> Html Msg
loopToggle model =
    Html.button
        [ Attr.classList [ ( "loop-toggle", True ), ( "loop-on", model.loop ) ]
        , Aria.pressed model.loop
        , Attr.title "Repeat the section while listening"
        , Events.onClick LoopToggled
        ]
        [ Html.span [ Attr.class "icon icon-loop", Attr.attribute "aria-hidden" "true" ] [], Html.text "Loop" ]


currentName : Session -> Model -> String
currentName session model =
    case model.temporaryRange of
        Just ( start, end ) ->
            Section.rangeName start end

        Nothing ->
            Piece.selectedSection session model |> Maybe.map .name |> Maybe.withDefault "Whole piece"


rangeLabel : Int -> Int -> String
rangeLabel start end =
    "m. " ++ String.fromInt start ++ "–" ++ String.fromInt end



-- MENU


menu : Session -> Model -> Html Msg
menu session model =
    Html.div [ Attr.class "popover section-menu", Attr.id "section-menu-popover", Attr.attribute "aria-label" "Sections", Attr.attribute "role" "dialog" ]
        (case ( model.sectionForm, model.detailsSectionId |> Maybe.andThen (findSection session model) ) of
            ( Just form, _ ) ->
                [ PieceSectionDetails.form model form ]

            ( Nothing, Just section ) ->
                [ PieceSectionDetails.view session model section ]

            ( Nothing, Nothing ) ->
                [ suggestionList session model
                , outlineList session model
                , Html.div [ Attr.class "section-menu-actions" ]
                    [ Html.button [ Attr.class "button", Events.onClick RangePickStarted ] [ Html.text "Select measures" ]
                    , Html.button [ Attr.class "button", Events.onClick NewSectionPressed ] [ Html.text "New section" ]
                    , Html.button [ Attr.class "button", Events.onClick SuggestPressed ] [ Html.text "Suggest sections" ]
                    ]
                ]
        )


findSection : Session -> Model -> String -> Maybe Section
findSection session model sectionId =
    Piece.outline session model
        |> Maybe.map SectionOutline.rows
        |> Maybe.withDefault []
        |> List.map .section
        |> List.filter (\section -> section.id == sectionId)
        |> List.head


outlineList : Session -> Model -> Html Msg
outlineList session model =
    let
        rows =
            Piece.outline session model |> Maybe.map SectionOutline.rows |> Maybe.withDefault []
    in
    Html.ul [ Attr.class "section-outline", Attr.attribute "aria-label" "Sections" ]
        (List.indexedMap (\position row -> outlineRow session model (keyAbove model position rows) row) rows |> List.concat)


{-| The key of the nearest section above a row, in the outline's nesting, whose key is known, or else the piece's key.
-}
keyAbove : Model -> Int -> List SectionOutline.Row -> Maybe Key
keyAbove model position rows =
    case List.drop position rows |> List.head of
        Just row ->
            List.take position rows
                |> List.foldl
                    (\earlier ancestors ->
                        if earlier.depth < row.depth then
                            earlier :: List.filter (\ancestor -> ancestor.depth < earlier.depth) ancestors

                        else
                            ancestors
                    )
                    []
                |> List.filterMap (.section >> sectionKey model)
                |> List.head
                |> orElse (Piece.pieceKey model)

        Nothing ->
            Nothing


orElse : Maybe a -> Maybe a -> Maybe a
orElse fallback value =
    case value of
        Just _ ->
            value

        Nothing ->
            fallback


sectionKey : Model -> Section -> Maybe Key
sectionKey model section =
    Piece.sectionKeySources model section |> (\( chosen, workedOut ) -> Key.shown chosen workedOut)


outlineRow : Session -> Model -> Maybe Key -> SectionOutline.Row -> List (Html Msg)
outlineRow session model above row =
    let
        section =
            row.section

        isWhole =
            section.id == model.piece.id

        selected =
            model.temporaryRange == Nothing && (model.selectedSectionId == Just section.id || (isWhole && model.selectedSectionId == Nothing))

        attempts =
            sectionAttempts session model section.id
    in
    Html.li [ Attr.classList [ ( "outline-row", True ), ( "outline-selected", selected ) ] ]
        ([ Html.button
            [ Attr.class "outline-select"
            , Attr.style "padding-left" (String.fromInt (12 + 16 * row.depth) ++ "px")
            , Aria.pressed selected
            , Events.onClick
                (SectionSelected
                    (if isWhole then
                        Nothing

                     else
                        Just section.id
                    )
                )
            ]
            [ Html.span [ Attr.class "section-name" ] [ Html.text section.name ]
            , Html.span [ Attr.class "section-range" ] [ Html.text (rangeLabel section.startMeasure section.endMeasure) ]
            ]
         , Html.span [ Attr.class "outline-key" ]
            [ if isWhole || (sectionKey model section /= Nothing && sectionKey model section /= above) then
                keyLabel model (Piece.sectionKeySources model section)

              else
                Html.text ""
            ]
         ]
            ++ Medal.columns (Score.shown Both attempts)
            ++ [ Html.button [ Attr.class "outline-more", Attr.attribute "aria-label" ("Details of " ++ section.name), Events.onClick (SectionDetailsOpened section.id) ] [ Html.text "⋯" ] ]
        )
        :: List.filterMap (handLine attempts) [ LeftOnly, RightOnly ]


{-| A line for one hand under a section, when that hand alone has scored higher than both hands in either mode.
-}
handLine : List Attempt -> Hands -> Maybe (Html Msg)
handLine attempts hands =
    let
        scoresOf mode =
            ( Score.best mode hands attempts, Score.best mode Both attempts )

        isHigher ( alone, together ) =
            Maybe.map .percent alone |> Maybe.map (\percent -> percent > (Maybe.map .percent together |> Maybe.withDefault -1)) |> Maybe.withDefault False
    in
    if isHigher (scoresOf LearnMode) || isHigher (scoresOf PerformMode) then
        Just
            (Html.li [ Attr.class "outline-row outline-hand" ]
                ([ Html.span [ Attr.class "outline-hand-name" ] [ Html.text (Hand.handsLabel hands) ]
                 , Html.span [] []
                 ]
                    ++ Medal.columns (Score.shown hands attempts)
                    ++ [ Html.span [] [] ]
                )
            )

    else
        Nothing


sectionAttempts : Session -> Model -> String -> List Attempt
sectionAttempts session model sectionId =
    Attempt.forSection sectionId (Session.attemptsForPiece model.piece.id session)


{-| The Learn and Perform medals of a section, or of the whole piece given the piece's id, with both hands, in the section menu's two medal columns.
-}
medals : Session -> Model -> String -> Html msg
medals session model sectionId =
    Html.span [ Attr.class "medals" ] (Medal.columns (Score.shown Both (sectionAttempts session model sectionId)))


{-| Only the medals a section, or the whole piece given the piece's id, has earned with both hands.
-}
earnedMedals : Session -> Model -> String -> Html msg
earnedMedals session model sectionId =
    Html.span [ Attr.class "medals" ] (Medal.onlyEarned (Score.shown Both (sectionAttempts session model sectionId)))


{-| The key of a section or a range of measures, given what the user chose, if anything, and the key the app
worked out. A "Key change" tag points it out when it differs from the piece's key.
-}
keyLabel : Model -> ( Maybe ChosenKey, Maybe Key ) -> Html msg
keyLabel model ( chosen, workedOut ) =
    Html.span [ Attr.class "section-key" ]
        [ KeyLabel.view chosen workedOut
        , if PieceKeys.isKeyChange (Piece.pieceKey model) (Key.shown chosen workedOut) then
            Html.span [ Attr.class "key-change" ] [ Html.text "Key change" ]

          else
            Html.text ""
        ]



-- SUGGESTIONS


suggestionList : Session -> Model -> Html Msg
suggestionList session model =
    case model.suggestions of
        NotSuggested ->
            Html.text ""

        NoneFound ->
            Html.p [ Attr.class "suggestions-empty", Attr.attribute "role" "status" ]
                [ Html.text "The app found nothing in the score to divide it by, such as double bars, key changes, or passages that return. Your sections are unchanged." ]

        Listed listed ->
            Html.section [ Attr.class "suggestions", Attr.attribute "aria-label" "Suggested sections" ]
                [ Html.div [ Attr.class "sections-header" ]
                    [ Html.h3 [] [ Html.text "Suggested sections" ]
                    , Html.button [ Attr.class "button", Events.onClick AllSuggestionsKept ] [ Html.text "Keep all" ]
                    ]
                , Html.ul [ Attr.class "section-list" ] (List.map (suggestionRow (Session.sectionsForPiece model.piece.id session) model) listed)
                ]


suggestionRow : List Section -> Model -> Suggested -> Html Msg
suggestionRow sections model suggested =
    let
        selected =
            model.temporaryRange == Just ( suggested.startMeasure, suggested.endMeasure )
    in
    Html.li [ Attr.classList [ ( "section-row", True ), ( "suggestion-row", True ), ( "section-selected", selected ) ], Attr.attribute "data-start-position" (String.fromInt suggested.position) ]
        [ Html.button [ Attr.class "section-select", Aria.pressed selected, Events.onClick (SuggestionSelected suggested) ]
            [ Html.span [ Attr.class "section-heading" ]
                [ Html.span [ Attr.class "section-name" ] [ Html.text suggested.name ]
                , Html.span [ Attr.class "section-range" ] [ Html.text (rangeLabel suggested.startMeasure suggested.endMeasure) ]
                ]
            , Html.span [ Attr.class "suggestion-reason" ] [ Html.text (String.join " · " suggested.reasons) ]
            , SectionSuggestions.match sections suggested
                |> Maybe.map (\text -> Html.span [ Attr.class "suggestion-match" ] [ Html.text text ])
                |> Maybe.withDefault (Html.text "")
            ]
        , Html.span [ Attr.class "section-actions" ]
            [ Html.button [ Attr.class "button button-quiet", Events.onClick (SuggestionKept suggested) ] [ Html.text "Keep" ]
            , Html.button [ Attr.class "button button-quiet", Events.onClick (SuggestionEditPressed suggested) ] [ Html.text "Edit" ]
            , Html.button [ Attr.class "button button-quiet", Events.onClick (SuggestionDismissed suggested) ] [ Html.text "Dismiss" ]
            ]
        ]


isLoaded : ScoreState -> Bool
isLoaded score =
    case score of
        Loaded _ ->
            True

        _ ->
            False
