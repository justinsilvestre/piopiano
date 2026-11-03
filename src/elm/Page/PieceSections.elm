module Page.PieceSections exposing (view)

{-| The panel listing a piece's sections, with each section's progress and history of attempts.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section exposing (Section)
import Page.Piece as Piece exposing (Model, Msg(..), RangePick(..), ScoreState(..))
import Progress.Attempt as Attempt exposing (Attempt)
import Progress.Mastery as Mastery
import Score.Hand as Hand exposing (Hands(..))
import Session exposing (Session)
import Ui.Aria as Aria
import Ui.Format as Format


view : Session -> Model -> Html Msg
view session model =
    case ( model.score, model.sectionsOpen ) of
        ( Loaded info, True ) ->
            let
                sections =
                    Section.wholePiece model.piece.id info.lastMeasure :: Session.sectionsForPiece model.piece.id session

                whole =
                    Section.wholePiece model.piece.id info.lastMeasure
            in
            Html.section [ Attr.class "sections", Attr.id "sections-panel", Attr.attribute "aria-label" "Sections" ]
                [ Html.div [ Attr.class "sections-header" ]
                    [ Html.h2 [] [ Html.text "Sections" ]
                    , Html.div [ Attr.class "button-row" ]
                        [ Html.button [ Attr.class "button", Events.onClick RangePickStarted, Attr.disabled (model.rangePick /= NotPicking) ] [ Html.text "Select measures" ]
                        , Html.button [ Attr.class "button", Events.onClick NewSectionPressed ] [ Html.text "New section" ]
                        , Html.button [ Attr.class "button button-quiet", Events.onClick SectionsToggled, Attr.attribute "aria-label" "Close sections" ] [ Html.text "✕" ]
                        ]
                    ]
                , temporaryRangeRow model
                , Maybe.map sectionForm model.sectionForm |> Maybe.withDefault (Html.text "")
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
                , Html.button [ Attr.class "button button-primary", Events.onClick SaveTemporaryPressed ] [ Html.text "Save as section" ]
                , Html.button [ Attr.class "button button-quiet", Events.onClick TemporaryRangeCleared ] [ Html.text "Clear" ]
                ]

        Nothing ->
            Html.text ""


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
            [ Html.span [ Attr.class "section-name" ] [ Html.text section.name ]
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


progressCells : Session -> List Attempt -> Html msg
progressCells session attempts =
    Html.span [ Attr.class "progress-cells" ]
        (Html.span [ Attr.class ("mastery mastery-" ++ masteryClass (Mastery.level attempts)) ] [ Html.text (Mastery.label (Mastery.level attempts)) ]
            :: List.map (handsCell session attempts) [ LeftOnly, Both, RightOnly ]
        )


handsCell : Session -> List Attempt -> Hands -> Html msg
handsCell session attempts hands =
    Html.span [ Attr.class "progress-cell", Attr.title (Hand.handsLabel hands) ]
        [ Html.text
            (shortHands hands
                ++ " "
                ++ (case Mastery.forHands hands attempts of
                        Just summary ->
                            Format.percent summary.best ++ " · " ++ Format.date session.zone summary.lastAt

                        Nothing ->
                            "—"
                   )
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
            [ Format.date session.zone attempt.startedAt, Attempt.modeLabel attempt.mode, Hand.handsLabel attempt.hands, String.fromInt attempt.tempoPercent ++ "%", Format.percent attempt.accuracy, Format.duration attempt.durationMs ]
        )


sectionForm : Piece.SectionForm -> Html Msg
sectionForm form =
    Html.form [ Attr.class "section-form", Events.onSubmit SectionFormSubmitted ]
        [ Html.label [] [ Html.text "Name", Html.input [ Attr.value form.name, Attr.placeholder "Optional, e.g. Second phrase", Events.onInput (\name -> SectionFormChanged { form | name = name }) ] [] ]
        , Html.label [] [ Html.text "From measure", Html.input [ Attr.type_ "number", Attr.value form.start, Events.onInput (\start -> SectionFormChanged { form | start = start }) ] [] ]
        , Html.label [] [ Html.text "To measure", Html.input [ Attr.type_ "number", Attr.value form.end, Events.onInput (\end -> SectionFormChanged { form | end = end }) ] [] ]
        , Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
        , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick SectionFormCancelled ] [ Html.text "Cancel" ]
        , form.error |> Maybe.map (\error -> Html.p [ Attr.class "form-error", Attr.attribute "role" "alert" ] [ Html.text error ]) |> Maybe.withDefault (Html.text "")
        ]


shortHands : Hands -> String
shortHands hands =
    case hands of
        LeftOnly ->
            "LH"

        Both ->
            "Both"

        RightOnly ->
            "RH"


masteryClass : Mastery.Level -> String
masteryClass level =
    case level of
        Mastery.NotPracticed ->
            "none"

        Mastery.Learning ->
            "learning"

        Mastery.Competent ->
            "competent"

        Mastery.Mastered ->
            "mastered"
