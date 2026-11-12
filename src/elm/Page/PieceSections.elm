module Page.PieceSections exposing (keyLabel, view)

{-| The panel listing a piece's sections, with each section's progress and history of attempts.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section exposing (Section)
import Page.Piece as Piece exposing (Model, Msg(..), RangePick(..), ScoreState(..), SuggestionList(..))
import Page.PieceKeys as PieceKeys
import Page.SectionSuggestions as SectionSuggestions exposing (Suggested)
import Progress.Attempt as Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score
import Score.Hand as Hand exposing (Hands(..))
import Score.Key as Key exposing (ChosenKey, Key)
import Session exposing (Session)
import Ui.Aria as Aria
import Ui.Format as Format
import Ui.KeyLabel as KeyLabel
import Ui.KeyPicker as KeyPicker
import Ui.Medal as Medal


view : Session -> Model -> Html Msg
view session model =
    case ( model.score, model.sectionsOpen ) of
        ( Loaded info, True ) ->
            let
                sections =
                    Section.wholePiece model.piece.id info.firstMeasure info.lastMeasure :: Session.sectionsForPiece model.piece.id session

                whole =
                    Section.wholePiece model.piece.id info.firstMeasure info.lastMeasure
            in
            Html.section [ Attr.class "sections", Attr.id "sections-panel", Attr.attribute "aria-label" "Sections" ]
                [ Html.div [ Attr.class "sections-header" ]
                    [ Html.h2 [] [ Html.text "Sections" ]
                    , Html.div [ Attr.class "button-row" ]
                        [ Html.button [ Attr.class "button", Events.onClick SuggestPressed ] [ Html.text "Suggest sections" ]
                        , Html.button [ Attr.class "button", Events.onClick RangePickStarted, Attr.disabled (model.rangePick /= NotPicking) ] [ Html.text "Select measures" ]
                        , Html.button [ Attr.class "button", Events.onClick NewSectionPressed ] [ Html.text "New section" ]
                        , Html.button [ Attr.class "button button-quiet", Events.onClick SectionsToggled, Attr.attribute "aria-label" "Close sections" ] [ Html.text "✕" ]
                        ]
                    ]
                , temporaryRangeRow model
                , Maybe.map (sectionForm model) model.sectionForm |> Maybe.withDefault (Html.text "")
                , suggestionList session model
                , Html.ul [ Attr.class "section-list" ] (List.map (sectionRow session model) (List.map (\section -> ( section, section.id == whole.id )) sections))
                ]

        _ ->
            Html.text ""


temporaryRangeRow : Model -> Html Msg
temporaryRangeRow model =
    case model.temporaryRange of
        Just ( start, end ) ->
            Html.div [ Attr.class "temporary-range" ]
                [ Html.span [] [ Html.text ("Selected measures " ++ String.fromInt start ++ "–" ++ String.fromInt end) ]
                , keyLabel model ( Nothing, Piece.rangeKey model ( start, end ) )
                , Html.button [ Attr.class "button button-primary", Events.onClick SaveTemporaryPressed ] [ Html.text "Save as section" ]
                , Html.button [ Attr.class "button button-quiet", Events.onClick TemporaryRangeCleared ] [ Html.text "Clear" ]
                ]

        Nothing ->
            Html.text ""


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
                , Html.span [ Attr.class "section-range" ] [ Html.text ("mm. " ++ String.fromInt suggested.startMeasure ++ "–" ++ String.fromInt suggested.endMeasure) ]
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


sectionRow : Session -> Model -> ( Section, Bool ) -> Html Msg
sectionRow session model ( section, isWhole ) =
    let
        attempts =
            Attempt.forSection section.id (Session.attemptsForPiece model.piece.id session)

        selected =
            model.temporaryRange == Nothing && (model.selectedSectionId == Just section.id || (isWhole && model.selectedSectionId == Nothing))
    in
    Html.li [ Attr.classList [ ( "section-row", True ), ( "section-selected", selected ) ] ]
        [ Html.button
            [ Attr.class "section-select"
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
            [ Html.span [ Attr.class "section-heading" ] [ Html.span [ Attr.class "section-name" ] [ Html.text section.name ], keyLabel model (Piece.sectionKeySources model section) ]
            , Html.span [ Attr.class "section-range" ] [ Html.text ("mm. " ++ String.fromInt section.startMeasure ++ "–" ++ String.fromInt section.endMeasure) ]
            ]
        , progressCells session attempts
        , Html.span [ Attr.class "section-actions" ]
            (Html.button [ Attr.class "button button-quiet", Events.onClick (HistoryToggled section.id) ] [ Html.text "History" ]
                :: Html.button [ Attr.class "button button-quiet", Events.onClick (DividePressed section), Attr.disabled (section.startMeasure == section.endMeasure) ] [ Html.text "Divide" ]
                :: (if isWhole then
                        []

                    else
                        [ Html.button [ Attr.class "button button-quiet", Events.onClick (EditSectionPressed section) ] [ Html.text "Edit" ]
                        , Html.button [ Attr.class "button button-quiet", Events.onClick (DeleteSectionPressed section.id) ] [ Html.text "Delete" ]
                        ]
                   )
            )
        , if model.historySectionId == Just section.id then
            historyTable session attempts

          else
            Html.text ""
        ]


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


progressCells : Session -> List Attempt -> Html msg
progressCells session attempts =
    Html.span [ Attr.class "progress-cells" ]
        (Medal.view LearnMode (Score.best LearnMode Both attempts)
            :: Medal.view PerformMode (Score.best PerformMode Both attempts)
            :: List.map (handsCell session attempts) [ LeftOnly, Both, RightOnly ]
        )


handsCell : Session -> List Attempt -> Hands -> Html msg
handsCell session attempts hands =
    Html.span [ Attr.class "progress-cell", Attr.title (Hand.handsLabel hands) ]
        [ Html.text
            (shortHands hands
                ++ " "
                ++ (Score.best LearnMode hands attempts |> Maybe.map (.percent >> Score.percentLabel) |> Maybe.withDefault "—")
                ++ (List.filter (\attempt -> attempt.hands == hands) attempts |> List.head |> Maybe.map (\latest -> " · " ++ Format.date session.zone latest.startedAt) |> Maybe.withDefault "")
            )
        ]


historyTable : Session -> List Attempt -> Html msg
historyTable session attempts =
    if List.isEmpty attempts then
        Html.p [ Attr.class "history-empty" ] [ Html.text "Not practiced yet." ]

    else
        Html.table [ Attr.class "history" ]
            [ Html.thead [] [ Html.tr [] (List.map (\label -> Html.th [] [ Html.text label ]) [ "Date", "Mode", "Hands", "Tempo", "Accuracy", "Time" ]) ]
            , Html.tbody [] (List.map (historyRow session) attempts)
            ]


historyRow : Session -> Attempt -> Html msg
historyRow session attempt =
    Html.tr []
        (List.map (\value -> Html.td [] [ Html.text value ])
            [ Format.date session.zone attempt.startedAt, Attempt.modeLabel attempt.mode, Hand.handsLabel attempt.hands, String.fromInt attempt.tempoPercent ++ "%", accuracyLabel attempt, Format.duration attempt.durationMs ]
        )


{-| The accuracy of an attempt, followed in Play mode by the share of notes played in time.
-}
accuracyLabel : Attempt -> String
accuracyLabel attempt =
    case attempt.mode of
        PerformMode ->
            Format.percent attempt.accuracy ++ " · " ++ Format.percentOrDash attempt.timing ++ " in time"

        LearnMode ->
            Format.percent attempt.accuracy


sectionForm : Model -> Piece.SectionForm -> Html Msg
sectionForm model form =
    Html.form [ Attr.class "section-form", Events.onSubmit SectionFormSubmitted ]
        [ Html.label [] [ Html.text "Name", Html.input [ Attr.value form.name, Attr.placeholder "Optional, e.g. Second phrase", Events.onInput (\name -> SectionFormChanged { form | name = name }) ] [] ]
        , Html.label [] [ Html.text "From measure", Html.input [ Attr.type_ "number", Attr.value form.start, Events.onInput (\start -> SectionFormChanged { form | start = start }) ] [] ]
        , Html.label [] [ Html.text "To measure", Html.input [ Attr.type_ "number", Attr.value form.end, Events.onInput (\end -> SectionFormChanged { form | end = end }) ] [] ]
        , KeyPicker.view "Key" (formRangeKey model form) form.chosenKey (\chosenKey -> SectionFormChanged { form | chosenKey = chosenKey })
        , Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
        , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick SectionFormCancelled ] [ Html.text "Cancel" ]
        , form.error |> Maybe.map (\error -> Html.p [ Attr.class "form-error", Attr.attribute "role" "alert" ] [ Html.text error ]) |> Maybe.withDefault (Html.text "")
        ]


{-| The key the app works out for the measures entered in the form, if they are numbers.
-}
formRangeKey : Model -> Piece.SectionForm -> Maybe Key.Key
formRangeKey model form =
    Maybe.map2 Tuple.pair (String.toInt (String.trim form.start)) (String.toInt (String.trim form.end))
        |> Maybe.andThen (Piece.rangeKey model)


shortHands : Hands -> String
shortHands hands =
    case hands of
        LeftOnly ->
            "LH"

        Both ->
            "Both"

        RightOnly ->
            "RH"
