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
import Score.Hand as Hand exposing (Hand(..), Hands(..))
import Score.Step as Step
import Session exposing (Session)
import Time
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge
import Ui.Keyboard as Keyboard


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    Html.main_ [ Attr.class "page page-piece" ]
        [ header session badge model
        , Html.div [ Attr.class "controls", Attr.attribute "data-sticky-header" "" ]
            [ toolbar session model
            , sectionsPanel session model
            , statusStrip session model
            ]
        , Html.div [ Attr.class "score-area" ] [ scoreSheet session model, hintKeyboards session model, summaryOverlay model ]
        , keyboardPanel session model
        ]


header : Session -> InstrumentBadge.State -> Model -> Html Msg
header session badge model =
    Html.header [ Attr.class "page-header" ]
        [ Html.a [ Attr.class "button button-quiet", Attr.href "/" ] [ Html.text "← Library" ]
        , Html.div [ Attr.class "piece-heading" ]
            [ Html.h1 [] [ Html.text model.piece.title ]
            , Html.p [ Attr.class "piece-composer" ] [ Html.text model.piece.composer ]
            ]
        , InstrumentBadge.view BadgeMsg session.midi badge
        ]



-- TOOLBAR


toolbar : Session -> Model -> Html Msg
toolbar session model =
    Html.div [ Attr.class "toolbar", Attr.attribute "role" "toolbar" ]
        [ transportButtons model
        , sectionsButton session model
        , handsControl model
        , tempoControl model
        , zoomControl model
        , iconToggle "Loop" "icon-loop" model.loop LoopToggled
        , iconToggle "Metronome" "icon-metronome" model.metronome MetronomeToggled
        , toggleButton "Keys" model.keyboardShown KeyboardToggled
        ]


iconToggle : String -> String -> Bool -> Msg -> Html Msg
iconToggle label iconClass on msg =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-icon", True ), ( "button-selected", on ) ]
        , Attr.attribute "aria-pressed" (boolString on)
        , Attr.attribute "aria-label" label
        , Attr.title label
        , Events.onClick msg
        ]
        [ Html.span [ Attr.class ("icon " ++ iconClass), Attr.attribute "aria-hidden" "true" ] [] ]


toggleButton : String -> Bool -> Msg -> Html Msg
toggleButton label on msg =
    Html.button [ Attr.classList [ ( "button", True ), ( "button-selected", on ) ], Attr.attribute "aria-pressed" (boolString on), Events.onClick msg ] [ Html.text label ]


{-| Names the range being listened to or practiced, and opens the list of sections.
-}
sectionsButton : Session -> Model -> Html Msg
sectionsButton session model =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "sections-button", True ), ( "button-selected", model.sectionsOpen ) ]
        , Attr.attribute "aria-expanded" (boolString model.sectionsOpen)
        , Attr.attribute "aria-controls" "sections-panel"
        , Attr.disabled (not (isLoaded model.score))
        , Events.onClick SectionsToggled
        ]
        [ Html.span [ Attr.class "sections-button-label" ] [ Html.text "Section" ]
        , Html.span [ Attr.class "sections-button-name" ] [ Html.text (currentSectionName session model) ]
        , Html.span [ Attr.attribute "aria-hidden" "true" ] [ Html.text "▾" ]
        ]


currentSectionName : Session -> Model -> String
currentSectionName session model =
    case ( model.temporaryRange, model.selectedSectionId ) of
        ( Just ( start, end ), _ ) ->
            Section.rangeName start end

        ( Nothing, Just id ) ->
            Session.sectionsForPiece model.piece.id session
                |> List.filter (\section -> section.id == id)
                |> List.head
                |> Maybe.map .name
                |> Maybe.withDefault "Whole piece"

        ( Nothing, Nothing ) ->
            "Whole piece"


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

            ( _, Dividing ( start, end ) divisions, _ ) ->
                [ Html.text ("Tap the measures where new sections begin · " ++ String.fromInt (List.length (Section.divide start end divisions)) ++ " part(s)")
                , Html.button [ Attr.class "button button-primary", Events.onClick DivisionFinished, Attr.disabled (List.isEmpty divisions) ] [ Html.text "Create sections" ]
                , cancelPick
                ]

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
                , Attr.attribute "range-start" (Piece.shownRange session model |> Maybe.map (Tuple.first >> String.fromInt) |> Maybe.withDefault "")
                , Attr.attribute "range-end" (Piece.shownRange session model |> Maybe.map (Tuple.second >> String.fromInt) |> Maybe.withDefault "")
                , Attr.attribute "divisions" (divisionsAttribute model.rangePick)
                , Attr.attribute "cursor-state" (cursorState model)
                , Attr.property "marks" (encodeMarks model)
                , Events.on "score-loaded" (Decode.map ScoreLoaded scoreInfoDecoder)
                , Events.on "score-error" (Decode.map ScoreFailed (Decode.at [ "detail", "message" ] Decode.string))
                , Events.on "measure-selected" (Decode.map MeasureTapped (Decode.at [ "detail", "measureNumber" ] Decode.int))
                , Events.on "cursor-placed" (Decode.map CursorPlaced cursorBoxDecoder)
                ]
                []


divisionsAttribute : RangePick -> String
divisionsAttribute rangePick =
    case rangePick of
        Dividing _ divisions ->
            List.map String.fromInt divisions |> String.join ","

        _ ->
            ""


cursorBoxDecoder : Decode.Decoder Piece.CursorBox
cursorBoxDecoder =
    Decode.field "detail"
        (Decode.map3 Piece.CursorBox
            (Decode.field "left" Decode.float)
            (Decode.field "top" Decode.float)
            (Decode.field "bottom" Decode.float)
        )


{-| A small piece of keyboard beside the cursor for each hand the user keeps missing, showing the
keys of the current step and the keys being held right now. It sits to the left of the cursor, over
music already played: the right hand's in the upper half of the line, the left hand's in the lower
half. At the start of a line, where there is no room, it sits above the music for the right hand and
below it for the left.
-}
hintKeyboards : Session -> Model -> Html Msg
hintKeyboards session model =
    case ( model.activity, model.cursorBox ) of
        ( Practicing practice, Just box ) ->
            Html.div [] (List.map (hintKeyboard box) (Engine.hints session.heldKeys practice.engine))

        _ ->
            Html.text ""


hintKeyboard : Piece.CursorBox -> Engine.Hint -> Html Msg
hintKeyboard box hint =
    let
        baseWidth =
            Keyboard.diagramWidth { targets = hint.midis, held = [], growsUpward = False } + hintChrome

        fitsBeside =
            box.left - baseWidth - hintMargin >= 0

        content =
            { targets = hint.midis, held = hint.held, growsUpward = not fitsBeside }
    in
    Html.div
        (Attr.attribute "role" "note"
            :: Attr.attribute "aria-label" (handName hint.hand ++ " hand: " ++ String.join ", " (List.map noteName hint.midis))
            :: Attr.style "left" (px (hintLeft box baseWidth - Keyboard.diagramGrowthLeft content))
            :: hintPlacement fitsBeside hint.hand box
        )
        [ Keyboard.diagram content ]


{-| Where the left edge of a hint goes when no keys are held: ending just before the cursor when it fits
there, centred on the cursor otherwise. Held keys outside the hint's own range widen it outward from
this position, so its target keys never move. Beside the cursor it widens only to the left, away from
the music it would otherwise cover.
-}
hintLeft : Piece.CursorBox -> Float -> Float
hintLeft box baseWidth =
    if box.left - baseWidth - hintMargin >= 0 then
        box.left - hintMargin - baseWidth

    else
        box.left - baseWidth / 2


hintPlacement : Bool -> Hand -> Piece.CursorBox -> List (Html.Attribute msg)
hintPlacement fitsBeside hand box =
    let
        middle =
            (box.top + box.bottom) / 2
    in
    case ( fitsBeside, hand ) of
        ( True, RightHand ) ->
            [ Attr.class "hint hint-up", Attr.style "top" (px (middle - hintGap)) ]

        ( True, LeftHand ) ->
            [ Attr.class "hint", Attr.style "top" (px (middle + hintGap)) ]

        ( False, RightHand ) ->
            [ Attr.class "hint hint-up", Attr.style "top" (px (max 0 box.top)) ]

        ( False, LeftHand ) ->
            [ Attr.class "hint", Attr.style "top" (px box.bottom) ]


{-| Half the space between the right-hand and left-hand hints when both sit beside the cursor.
-}
hintGap : Float
hintGap =
    3


{-| The space between a hint and the cursor.
-}
hintMargin : Float
hintMargin =
    6


{-| The width a hint adds around its keyboard: padding and border on both sides.
-}
hintChrome : Float
hintChrome =
    10


handName : Hand -> String
handName hand =
    case hand of
        RightHand ->
            "Right"

        LeftHand ->
            "Left"


px : Float -> String
px value =
    String.fromFloat value ++ "px"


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
