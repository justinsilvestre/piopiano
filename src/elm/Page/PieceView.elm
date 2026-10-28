module Page.PieceView exposing (view)

{-| The score view: notation, transport controls, practice feedback, sections, and the on-screen keyboard.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Json.Encode as Encode
import Library.Section as Section exposing (Section)
import Page.Piece as Piece exposing (Activity(..), Model, Msg(..), RangePick(..), ScoreState(..))
import Practice.Engine as Engine
import Progress.Attempt as Attempt exposing (Attempt)
import Progress.Mastery as Mastery
import Score.Hand as Hand exposing (Hands(..))
import Score.Step as Step
import Session exposing (Session)
import Time
import Ui.Format as Format
import Ui.Keyboard as Keyboard


view : Session -> Model -> Html Msg
view session model =
    Html.main_ [ Attr.class "page page-piece" ]
        [ header model
        , Html.div [ Attr.class "controls" ] [ toolbar session model, statusStrip session model ]
        , Html.div [ Attr.class "score-area" ] [ scoreSheet session model, summaryOverlay model ]
        , sectionsPanel session model
        , keyboardPanel session model
        ]


header : Model -> Html Msg
header model =
    Html.header [ Attr.class "page-header" ]
        [ Html.a [ Attr.class "button button-quiet", Attr.href "/" ] [ Html.text "← Library" ]
        , Html.div [ Attr.class "piece-heading" ]
            [ Html.h1 [] [ Html.text model.piece.title ]
            , Html.p [ Attr.class "piece-composer" ] [ Html.text model.piece.composer ]
            ]
        ]



-- TOOLBAR


toolbar : Session -> Model -> Html Msg
toolbar session model =
    Html.div [ Attr.class "toolbar", Attr.attribute "role" "toolbar" ]
        [ transportButtons model
        , handsControl model
        , tempoControl model
        , zoomControl model
        , Html.button [ Attr.classList [ ( "button", True ), ( "button-selected", model.loop ) ], Attr.attribute "aria-pressed" (boolString model.loop), Events.onClick LoopToggled ] [ Html.text "Loop" ]
        , Html.button [ Attr.classList [ ( "button", True ), ( "button-selected", model.keyboardShown ) ], Attr.attribute "aria-pressed" (boolString model.keyboardShown), Events.onClick KeyboardToggled ] [ Html.text "Keys" ]
        , instrumentBadge session
        ]


transportButtons : Model -> Html Msg
transportButtons model =
    Html.div [ Attr.class "transport" ]
        (case model.activity of
            Listening ->
                [ Html.button [ Attr.class "button button-primary", Events.onClick PausePressed ] [ Html.text "Pause" ]
                , Html.button [ Attr.class "button", Events.onClick StopPressed ] [ Html.text "Stop" ]
                ]

            Practicing _ ->
                [ Html.button [ Attr.class "button button-danger", Events.onClick PracticeStopped ] [ Html.text "Stop practicing" ] ]

            _ ->
                idleTransportButtons (isLoaded model.score)
        )


idleTransportButtons : Bool -> List (Html Msg)
idleTransportButtons ready =
    [ Html.button [ Attr.class "button button-primary", Attr.disabled (not ready), Events.onClick PlayPressed ] [ Html.text "Play" ]
    , Html.button [ Attr.class "button", Attr.disabled (not ready), Events.onClick StopPressed ] [ Html.text "Stop" ]
    , Html.button [ Attr.class "button button-accent", Attr.disabled (not ready), Events.onClick PracticePressed ] [ Html.text "Practice" ]
    ]


handsControl : Model -> Html Msg
handsControl model =
    Html.div [ Attr.class "segmented", Attr.attribute "role" "group", Attr.attribute "aria-label" "Hands" ]
        (List.map (handsButton model.hands) [ ( LeftOnly, "Left" ), ( Both, "Both" ), ( RightOnly, "Right" ) ])


handsButton : Hands -> ( Hands, String ) -> Html Msg
handsButton current ( hands, label ) =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-selected", current == hands ) ]
        , Attr.attribute "aria-pressed" (boolString (current == hands))
        , Events.onClick (HandsChosen hands)
        ]
        [ Html.text label ]


tempoControl : Model -> Html Msg
tempoControl model =
    Html.label [ Attr.class "slider" ]
        [ Html.span [] [ Html.text ("Tempo " ++ String.fromInt model.tempoPercent ++ "%") ]
        , Html.input [ Attr.type_ "range", Attr.min "20", Attr.max "150", Attr.step "5", Attr.value (String.fromInt model.tempoPercent), onIntInput TempoChanged ] []
        ]


zoomControl : Model -> Html Msg
zoomControl model =
    Html.label [ Attr.class "slider" ]
        [ Html.span [] [ Html.text ("Zoom " ++ String.fromInt model.zoomPercent ++ "%") ]
        , Html.input [ Attr.type_ "range", Attr.min "40", Attr.max "200", Attr.step "10", Attr.value (String.fromInt model.zoomPercent), onIntInput ZoomChanged ] []
        ]


instrumentBadge : Session -> Html msg
instrumentBadge session =
    let
        ( text, connected ) =
            case ( session.midi.supported, session.midi.inputs ) of
                ( False, _ ) ->
                    ( "No MIDI in this browser", False )

                ( True, [] ) ->
                    ( "No instrument", False )

                ( True, inputs ) ->
                    ( List.filter (\device -> Just device.id == session.midi.activeInputId) inputs |> List.head |> Maybe.map .name |> Maybe.withDefault "Instrument connected", True )
    in
    Html.span [ Attr.classList [ ( "instrument-badge", True ), ( "instrument-connected", connected ) ], Attr.title text ] [ Html.text text ]



-- STATUS


statusStrip : Session -> Model -> Html Msg
statusStrip session model =
    Html.div [ Attr.class "status-strip", Attr.attribute "aria-live" "polite" ]
        (case ( model.score, model.rangePick, model.activity ) of
            ( Loading, _, _ ) ->
                [ Html.text "Rendering score…" ]

            ( Failed _, _, _ ) ->
                []

            ( _, PickingStart, _ ) ->
                [ Html.text "Tap the first measure of the range.", cancelPick ]

            ( _, PickingEnd start, _ ) ->
                [ Html.text ("Range starts at measure " ++ String.fromInt start ++ ". Tap the last measure."), cancelPick ]

            ( _, _, Practicing practice ) ->
                practiceStatus session model practice

            ( _, _, Listening ) ->
                [ Html.text ("Listening · " ++ Hand.handsLabel model.hands ++ " · " ++ rangeLabel session model) ]

            _ ->
                [ Html.text (rangeLabel session model ++ " · tap a measure to move the cursor") ]
        )


cancelPick : Html Msg
cancelPick =
    Html.button [ Attr.class "button button-quiet", Events.onClick RangePickCancelled ] [ Html.text "Cancel" ]


practiceStatus : Session -> Model -> Piece.Practice -> List (Html Msg)
practiceStatus session model practice =
    let
        pending =
            Engine.pendingMidis practice.engine |> List.map noteName |> String.join " "

        wrong =
            model.wrongMidi |> Maybe.map (\midi -> " · ✗ wrong: " ++ noteName midi) |> Maybe.withDefault ""
    in
    [ Html.span [ Attr.class "practice-pending" ] [ Html.text ("Play: " ++ pending) ]
    , Html.span [ Attr.class "practice-wrong" ] [ Html.text wrong ]
    , Html.span [ Attr.class "practice-stats" ]
        [ Html.text (Format.percent (Engine.accuracy practice.engine) ++ " · " ++ Format.duration (Time.posixToMillis session.now - Time.posixToMillis practice.startedAt) ++ " · " ++ rangeLabel session model) ]
    ]


rangeLabel : Session -> Model -> String
rangeLabel session model =
    case Piece.activeRange session model of
        Just ( first, last ) ->
            "Measures " ++ String.fromInt first ++ "–" ++ String.fromInt last

        Nothing ->
            ""



-- SCORE


scoreSheet : Session -> Model -> Html Msg
scoreSheet session model =
    case model.score of
        Failed reason ->
            Html.div [ Attr.class "score-error" ]
                [ Html.h2 [] [ Html.text "This piece could not be displayed" ]
                , Html.p [] [ Html.text reason ]
                , Html.a [ Attr.class "button", Attr.href "/" ] [ Html.text "Back to the library" ]
                ]

        _ ->
            Html.node "score-sheet"
                [ Attr.property "xml" (Encode.string model.piece.musicXml)
                , Attr.attribute "cursor-index" (String.fromInt model.cursor)
                , Attr.attribute "zoom" (String.fromInt model.zoomPercent)
                , Attr.attribute "range-start" (Piece.activeRange session model |> Maybe.map (Tuple.first >> String.fromInt) |> Maybe.withDefault "")
                , Attr.attribute "range-end" (Piece.activeRange session model |> Maybe.map (Tuple.second >> String.fromInt) |> Maybe.withDefault "")
                , Attr.attribute "cursor-state" (cursorState model)
                , Attr.property "marks" (encodeMarks model)
                , Events.on "score-loaded" (Decode.map ScoreLoaded scoreInfoDecoder)
                , Events.on "score-error" (Decode.map ScoreFailed (Decode.at [ "detail", "message" ] Decode.string))
                , Events.on "measure-selected" (Decode.map MeasureTapped (Decode.at [ "detail", "measureNumber" ] Decode.int))
                ]
                []


cursorState : Model -> String
cursorState model =
    case ( model.activity, model.wrongMidi ) of
        ( Practicing _, Just _ ) ->
            "wrong"

        ( Practicing _, Nothing ) ->
            "waiting"

        ( Listening, _ ) ->
            "playing"

        _ ->
            "idle"


encodeMarks : Model -> Encode.Value
encodeMarks model =
    Encode.object
        [ ( "correct", Encode.list Encode.int model.correctMidis )
        , ( "wrong", Maybe.map Encode.int model.wrongMidi |> Maybe.withDefault Encode.null )
        ]


scoreInfoDecoder : Decode.Decoder Piece.ScoreInfo
scoreInfoDecoder =
    Decode.field "detail"
        (Decode.map3 Piece.ScoreInfo
            (Decode.field "steps" Step.listDecoder)
            (Decode.field "firstMeasure" Decode.int)
            (Decode.field "lastMeasure" Decode.int)
        )


summaryOverlay : Model -> Html Msg
summaryOverlay model =
    case model.activity of
        Summary summary durationMs ->
            Html.div [ Attr.class "summary", Attr.attribute "role" "dialog", Attr.attribute "aria-label" "Practice summary" ]
                [ Html.h2 [] [ Html.text "Section complete" ]
                , Html.dl []
                    [ Html.dt [] [ Html.text "Accuracy" ]
                    , Html.dd [ Attr.class "summary-accuracy" ] [ Html.text (Format.percent summary.accuracy) ]
                    , Html.dt [] [ Html.text "Wrong notes" ]
                    , Html.dd [] [ Html.text (String.fromInt summary.wrongCount) ]
                    , Html.dt [] [ Html.text "Time" ]
                    , Html.dd [] [ Html.text (Format.duration durationMs) ]
                    , Html.dt [] [ Html.text "Hands" ]
                    , Html.dd [] [ Html.text (Hand.handsLabel summary.hands) ]
                    ]
                , Html.p [ Attr.class "summary-note" ]
                    [ Html.text
                        (if Piece.activeSectionId model == Nothing then
                            "Save this range as a section to track progress on it."

                         else
                            "Recorded in this section's progress."
                        )
                    ]
                , Html.div [ Attr.class "button-row" ]
                    [ Html.button [ Attr.class "button button-accent", Events.onClick PracticePressed ] [ Html.text "Practice again" ]
                    , Html.button [ Attr.class "button", Events.onClick SummaryDismissed ] [ Html.text "Done" ]
                    ]
                ]

        _ ->
            Html.text ""



-- SECTIONS


sectionsPanel : Session -> Model -> Html Msg
sectionsPanel session model =
    case model.score of
        Loaded info ->
            let
                sections =
                    Section.wholePiece model.piece.id info.lastMeasure :: Session.sectionsForPiece model.piece.id session

                whole =
                    Section.wholePiece model.piece.id info.lastMeasure
            in
            Html.section [ Attr.class "sections" ]
                [ Html.div [ Attr.class "sections-header" ]
                    [ Html.h2 [] [ Html.text "Sections" ]
                    , Html.div [ Attr.class "button-row" ]
                        [ Html.button [ Attr.class "button", Events.onClick RangePickStarted, Attr.disabled (model.rangePick /= NotPicking) ] [ Html.text "Select measures" ]
                        , Html.button [ Attr.class "button", Events.onClick NewSectionPressed ] [ Html.text "New section" ]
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
            , Attr.attribute "aria-pressed" (boolString selected)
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
        [ Html.label [] [ Html.text "Name", Html.input [ Attr.value form.name, Attr.placeholder "e.g. Second phrase", Events.onInput (\name -> SectionFormChanged { form | name = name }) ] [] ]
        , Html.label [] [ Html.text "From measure", Html.input [ Attr.type_ "number", Attr.value form.start, Events.onInput (\start -> SectionFormChanged { form | start = start }) ] [] ]
        , Html.label [] [ Html.text "To measure", Html.input [ Attr.type_ "number", Attr.value form.end, Events.onInput (\end -> SectionFormChanged { form | end = end }) ] [] ]
        , Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
        , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick SectionFormCancelled ] [ Html.text "Cancel" ]
        , form.error |> Maybe.map (\error -> Html.p [ Attr.class "form-error", Attr.attribute "role" "alert" ] [ Html.text error ]) |> Maybe.withDefault (Html.text "")
        ]



-- KEYBOARD


keyboardPanel : Session -> Model -> Html Msg
keyboardPanel session model =
    if model.keyboardShown then
        Keyboard.view { onNoteOn = ScreenKeyPressed, onNoteOff = ScreenKeyReleased, lowest = 36, highest = 96, highlighted = session.heldKeys }

    else
        Html.text ""



-- HELPERS


isLoaded : ScoreState -> Bool
isLoaded score =
    case score of
        Loaded _ ->
            True

        _ ->
            False


onIntInput : (Int -> Msg) -> Html.Attribute Msg
onIntInput toMsg =
    Events.onInput (String.toInt >> Maybe.map toMsg >> Maybe.withDefault (ZoomChanged 100))


shortHands : Hands -> String
shortHands hands =
    case hands of
        LeftOnly ->
            "LH"

        Both ->
            "Both"

        RightOnly ->
            "RH"


noteName : Int -> String
noteName midi =
    let
        names =
            [ "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B" ]
    in
    (List.drop (modBy 12 midi) names |> List.head |> Maybe.withDefault "?") ++ String.fromInt (midi // 12 - 1)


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


boolString : Bool -> String
boolString value =
    if value then
        "true"

    else
        "false"
