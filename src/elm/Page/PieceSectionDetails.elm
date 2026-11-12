module Page.PieceSectionDetails exposing (form, view)

{-| A section's details, shown in the section menu in place of the list: its scores for each hand in each mode, the score needed for the next medal, its attempts, and the means to change it.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section exposing (Section)
import Page.Piece as Piece exposing (Model, Msg(..))
import Progress.Attempt as Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score
import Score.Hand as Hand exposing (Hands(..))
import Score.Key as Key
import Session exposing (Session)
import Ui.Format as Format
import Ui.KeyLabel as KeyLabel
import Ui.KeyPicker as KeyPicker
import Ui.Medal as Medal


view : Session -> Model -> Section -> Html Msg
view session model section =
    let
        attempts =
            Attempt.forSection section.id (Session.attemptsForPiece model.piece.id session)

        isWhole =
            section.id == model.piece.id
    in
    Html.section [ Attr.class "section-details", Attr.attribute "aria-label" ("Details of " ++ section.name) ]
        [ Html.button [ Attr.class "button button-quiet section-details-back", Events.onClick SectionDetailsClosed ] [ Html.text "‹ Sections" ]
        , Html.h3 [] [ Html.text section.name ]
        , Html.p [ Attr.class "section-details-range" ]
            [ Html.text ("Measures " ++ String.fromInt section.startMeasure ++ "–" ++ String.fromInt section.endMeasure ++ " · ")
            , (\( chosen, workedOut ) -> KeyLabel.view chosen workedOut) (Piece.sectionKeySources model section)
            ]
        , Html.div [ Attr.class "section-details-modes" ] (List.map (modeScores session attempts) [ LearnMode, PerformMode ])
        , historyTable session attempts
        , Html.div [ Attr.class "button-row" ]
            (Html.button [ Attr.class "button", Events.onClick (DividePressed section), Attr.disabled (section.startMeasure == section.endMeasure) ] [ Html.text "Divide" ]
                :: (if isWhole then
                        []

                    else
                        [ Html.button [ Attr.class "button", Events.onClick (EditSectionPressed section) ] [ Html.text "Edit" ]
                        , Html.button [ Attr.class "button button-danger-quiet", Events.onClick (DeleteSectionPressed section.id) ] [ Html.text "Delete" ]
                        ]
                   )
            )
        , if model.confirmingDelete == Just section.id then
            Html.div [ Attr.class "confirm", Attr.attribute "role" "alertdialog", Attr.attribute "aria-label" "Delete section" ]
                [ Html.p [] [ Html.text ("Delete " ++ section.name ++ " and its history? This can't be undone.") ]
                , Html.button [ Attr.class "button button-danger", Events.onClick (DeleteSectionConfirmed section.id) ] [ Html.text "Delete section" ]
                , Html.button [ Attr.class "button", Events.onClick DeleteSectionCancelled ] [ Html.text "Cancel" ]
                ]

          else
            Html.text ""
        ]


{-| One mode's medal, its score for each hand with when it was last played, and the score needed for the next medal.
-}
modeScores : Session -> List Attempt -> Mode -> Html Msg
modeScores session attempts mode =
    let
        best =
            bestOf mode Both attempts
    in
    Html.div [ Attr.class "section-details-mode" ]
        [ Html.h4 [] [ Html.text (Attempt.modeLabel mode) ]
        , Medal.view mode best
        , Html.ul [ Attr.class "hands-scores" ] (List.map (handsScore session attempts mode) [ LeftOnly, Both, RightOnly ])
        , Html.p [ Attr.class "medal-target" ] [ Html.text (target best) ]
        ]


handsScore : Session -> List Attempt -> Mode -> Hands -> Html msg
handsScore session attempts mode hands =
    let
        matching =
            List.filter (\attempt -> (attempt.mode == mode || mode == LearnMode) && attempt.hands == hands) attempts
    in
    Html.li []
        [ Html.span [ Attr.class "hands-name" ] [ Html.text (Hand.handsLabel hands) ]
        , Html.text
            (case ( bestOf mode hands attempts, List.head matching ) of
                ( Just score, Just latest ) ->
                    " " ++ Score.percentLabel score.percent ++ " · " ++ Format.date session.zone latest.startedAt

                _ ->
                    " —"
            )
        ]


{-| The best score in a mode. A Learn score counts Perform runs too, since performing a passage shows its notes are learned.
-}
bestOf : Mode -> Hands -> List Attempt -> Maybe Score.Score
bestOf mode =
    case mode of
        LearnMode ->
            Score.learned

        PerformMode ->
            Score.best PerformMode


{-| The score needed for the next medal, such as "Score 95% for Gold".
-}
target : Maybe Score.Score -> String
target best =
    case Score.nextMedal best of
        Just ( Score.Perfect, _ ) ->
            "Score 100% with no mistakes for Perfect"

        Just ( medal, percent ) ->
            "Score " ++ Score.percentLabel percent ++ " for " ++ Score.medalLabel medal

        Nothing ->
            "Perfect"


historyTable : Session -> List Attempt -> Html msg
historyTable session attempts =
    if List.isEmpty attempts then
        Html.p [ Attr.class "history-empty" ] [ Html.text "Not practiced yet." ]

    else
        Html.table [ Attr.class "history" ]
            [ Html.thead [] [ Html.tr [] (List.map (\label -> Html.th [] [ Html.text label ]) [ "Date", "Mode", "Hands", "Tempo", "Score", "Time" ]) ]
            , Html.tbody [] (List.map (historyRow session) attempts)
            ]


historyRow : Session -> Attempt -> Html msg
historyRow session attempt =
    Html.tr []
        (List.map (\value -> Html.td [] [ Html.text value ])
            [ Format.date session.zone attempt.startedAt, Attempt.modeLabel attempt.mode, Hand.handsLabel attempt.hands, String.fromInt attempt.tempoPercent ++ "%", Score.percentLabel (Score.ofAttempt attempt).percent, Format.duration attempt.durationMs ]
        )


{-| The form for naming a new section or changing an existing one.
-}
form : Model -> Piece.SectionForm -> Html Msg
form model sectionForm =
    Html.form [ Attr.class "section-form", Events.onSubmit SectionFormSubmitted ]
        [ Html.label [] [ Html.text "Name", Html.input [ Attr.value sectionForm.name, Attr.placeholder "Optional, e.g. Second phrase", Events.onInput (\name -> SectionFormChanged { sectionForm | name = name }) ] [] ]
        , Html.label [] [ Html.text "From measure", Html.input [ Attr.type_ "number", Attr.value sectionForm.start, Events.onInput (\start -> SectionFormChanged { sectionForm | start = start }) ] [] ]
        , Html.label [] [ Html.text "To measure", Html.input [ Attr.type_ "number", Attr.value sectionForm.end, Events.onInput (\end -> SectionFormChanged { sectionForm | end = end }) ] [] ]
        , KeyPicker.view "Key" (formRangeKey model sectionForm) sectionForm.chosenKey (\chosenKey -> SectionFormChanged { sectionForm | chosenKey = chosenKey })
        , Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
        , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick SectionFormCancelled ] [ Html.text "Cancel" ]
        , sectionForm.error |> Maybe.map (\error -> Html.p [ Attr.class "form-error", Attr.attribute "role" "alert" ] [ Html.text error ]) |> Maybe.withDefault (Html.text "")
        ]


{-| The key the app works out for the measures entered in the form, if they are numbers.
-}
formRangeKey : Model -> Piece.SectionForm -> Maybe Key.Key
formRangeKey model sectionForm =
    Maybe.map2 Tuple.pair (String.toInt (String.trim sectionForm.start)) (String.toInt (String.trim sectionForm.end))
        |> Maybe.andThen (Piece.rangeKey model)
