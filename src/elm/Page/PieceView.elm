module Page.PieceView exposing (view)

{-| The score view: notation, transport controls, practice feedback, sections, and the on-screen keyboard.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Json.Encode as Encode
import Library.Piece exposing (Edition)
import Library.Section as Section
import Page.Piece as Piece exposing (Activity(..), Model, Msg(..), Origin(..), RangePick(..), ScoreState(..), SuggestionList(..))
import Page.PieceGradeLine as PieceGradeLine
import Page.PieceHints as PieceHints
import Page.PieceKeys as PieceKeys
import Page.PiecePlay as PiecePlay
import Page.PieceSectionOffer as PieceSectionOffer
import Page.PieceSections as PieceSections
import Play.Engine as PlayEngine
import Practice.Engine as Engine
import Score.Hand as Hand exposing (Hands(..))
import Score.Measure as Measure
import Score.Step as Step
import Session exposing (Session)
import Time
import Ui.Aria as Aria
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge
import Ui.KeyLabel as KeyLabel
import Ui.KeyPicker as KeyPicker
import Ui.Keyboard as Keyboard
import Ui.Note as Note


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    Html.main_ [ Attr.class "page page-piece" ]
        [ header session badge model
        , Html.div [ Attr.class "controls", Attr.attribute "data-sticky-header" "" ]
            [ toolbar session model
            , PieceSections.view session model
            , statusStrip session model
            ]
        , Html.div [ Attr.class "score-area" ] [ scoreSheet session model, PieceHints.view session model, summaryOverlay model ]
        , keyboardPanel session model
        ]


header : Session -> InstrumentBadge.State -> Model -> Html Msg
header session badge model =
    Html.header [ Attr.class "piece-header" ]
        (Html.div [ Attr.class "piece-header-bar" ]
            [ backLink model.origin
            , InstrumentBadge.view BadgeMsg session.midi badge
            ]
            :: Html.h1 [ Attr.class "piece-header-title" ] [ Html.text model.piece.title ]
            :: libraryDetails session model
        )


backLink : Origin -> Html Msg
backLink origin =
    case origin of
        FromLibrary ->
            Html.a [ Attr.class "button button-quiet piece-header-back", Attr.href "/" ] [ Html.text "← Library" ]

        Generated ->
            Html.a [ Attr.class "button button-quiet piece-header-back", Attr.href "/scales" ] [ Html.text "← Scales" ]


{-| The composer, edition, key, and grade of a library piece. A generated piece has none of these.
-}
libraryDetails : Session -> Model -> List (Html Msg)
libraryDetails session model =
    case model.origin of
        FromLibrary ->
            [ byline session model
            , editionLine model.piece.edition
            , Html.div [ Attr.class "piece-facts" ]
                [ pieceKeyLine model
                , PieceGradeLine.view session (loadedMeasures model.score) model.piece.id
                ]
            ]

        Generated ->
            []


{-| The composer, and the collection a built-in piece belongs to, linking to it.
-}
byline : Session -> Model -> Html Msg
byline session model =
    Html.p [ Attr.class "piece-byline" ]
        (Html.span [ Attr.class "piece-composer" ] [ Html.text model.piece.composer ]
            :: collectionLink session model.piece.id
        )


collectionLink : Session -> String -> List (Html Msg)
collectionLink session pieceId =
    case List.filter (\collection -> List.member pieceId collection.pieces) session.collections of
        collection :: _ ->
            [ Html.span [ Attr.class "piece-collection" ]
                [ Html.text "from "
                , Html.a [ Attr.href ("/collection/" ++ collection.id) ] [ Html.text collection.title ]
                ]
            ]

        [] ->
            []


{-| Where a built-in piece's edition comes from, and under what license.
-}
editionLine : Maybe Edition -> Html Msg
editionLine edition =
    case edition of
        Just { license, source } ->
            Html.p [ Attr.class "piece-edition" ]
                [ Html.a [ Attr.href source, Attr.target "_blank", Attr.rel "noopener" ] [ Html.text "Source of this edition" ]
                , Html.text (" · " ++ license)
                ]

        Nothing ->
            Html.text ""


{-| The piece's key, and the means to choose another once the score has loaded.
-}
pieceKeyLine : Model -> Html Msg
pieceKeyLine model =
    Html.div [ Attr.class "piece-fact piece-key" ]
        (KeyLabel.view model.piece.chosenKey (PieceKeys.ofPiece model.keys)
            :: (if isLoaded model.score then
                    pieceKeyControls model

                else
                    []
               )
        )


pieceKeyControls : Model -> List (Html Msg)
pieceKeyControls model =
    if model.pieceKeyPickerOpen then
        [ KeyPicker.view "Key of the piece" (PieceKeys.ofPiece model.keys) model.piece.chosenKey PieceKeyChosen
        , Html.button [ Attr.class "button button-quiet button-small", Events.onClick PieceKeyPickerToggled ] [ Html.text "Done" ]
        ]

    else
        [ Html.button [ Attr.class "button button-quiet button-small", Events.onClick PieceKeyPickerToggled ] [ Html.text "Change key" ] ]



-- TOOLBAR


toolbar : Session -> Model -> Html Msg
toolbar session model =
    case model.activity of
        Playing _ ->
            Html.div [ Attr.class "toolbar", Attr.attribute "role" "toolbar" ] [ transportButtons model ]

        _ ->
            fullToolbar session model


fullToolbar : Session -> Model -> Html Msg
fullToolbar session model =
    Html.div [ Attr.class "toolbar", Attr.attribute "role" "toolbar" ]
        [ transportButtons model
        , if model.origin == Generated then
            Html.text ""

          else
            sectionsButton session model
        , if isOneHanded model.score then
            Html.text ""

          else
            handsControl model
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
        , Aria.pressed on
        , Attr.attribute "aria-label" label
        , Attr.title label
        , Events.onClick msg
        ]
        [ Html.span [ Attr.class ("icon " ++ iconClass), Attr.attribute "aria-hidden" "true" ] [] ]


toggleButton : String -> Bool -> Msg -> Html Msg
toggleButton label on msg =
    Html.button [ Attr.classList [ ( "button", True ), ( "button-selected", on ) ], Aria.pressed on, Events.onClick msg ] [ Html.text label ]


{-| Names the range being listened to or practiced, and opens the list of sections.
-}
sectionsButton : Session -> Model -> Html Msg
sectionsButton session model =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "sections-button", True ), ( "button-selected", model.sectionsOpen ) ]
        , Aria.expanded model.sectionsOpen
        , Attr.attribute "aria-controls" "sections-panel"
        , Attr.disabled (not (isLoaded model.score))
        , Events.onClick SectionsToggled
        ]
        [ Html.span [ Attr.class "sections-button-label" ] [ Html.text "Section" ]
        , Html.span [ Attr.class "sections-button-name" ] [ Html.text (currentSectionName session model) ]
        , Html.span [ Attr.class "sections-button-key" ] [ PieceSections.keyLabel model (Piece.activeKeySources session model) ]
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

            Playing _ ->
                [ Html.button [ Attr.class "button button-danger", Events.onClick StopPressed ] [ Html.text "Stop playing" ] ]

            _ ->
                idleTransportButtons (isLoaded model.score)
        )


idleTransportButtons : Bool -> List (Html Msg)
idleTransportButtons ready =
    [ Html.button [ Attr.class "button button-primary", Attr.disabled (not ready), Events.onClick PlayPressed ] [ Html.text "Listen" ]
    , Html.button [ Attr.class "button", Attr.disabled (not ready), Events.onClick StopPressed ] [ Html.text "Stop" ]
    , Html.button [ Attr.class "button button-accent", Attr.disabled (not ready), Events.onClick PracticePressed ] [ Html.text "Practice" ]
    , Html.button [ Attr.class "button button-accent", Attr.disabled (not ready), Events.onClick PlayModePressed ] [ Html.text "Play" ]
    ]


handsControl : Model -> Html Msg
handsControl model =
    Html.div [ Attr.class "segmented", Attr.attribute "role" "group", Attr.attribute "aria-label" "Hands" ]
        (List.map (handsButton model.hands) [ ( LeftOnly, "Left" ), ( Both, "Both" ), ( RightOnly, "Right" ) ])


handsButton : Hands -> ( Hands, String ) -> Html Msg
handsButton current ( hands, label ) =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-selected", current == hands ) ]
        , Aria.pressed (current == hands)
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
        (case model.sectionOffer of
            Just measure ->
                PieceSectionOffer.view session (currentSectionName session model) measure model

            Nothing ->
                statusContent session model
        )


statusContent : Session -> Model -> List (Html Msg)
statusContent session model =
    case ( model.score, model.rangePick, model.activity ) of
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

        ( _, _, Playing run ) ->
            if PiecePlay.countingIn run then
                [ Html.span [ Attr.class "play-count-in" ] [ Html.text "Count-in…" ] ]

            else
                [ Html.text ("Playing · " ++ Hand.handsLabel model.hands ++ " · " ++ String.fromInt model.tempoPercent ++ "% · " ++ rangeLabel session model) ]

        _ ->
            [ Html.text (rangeLabel session model ++ " · tap a measure to move the cursor") ]


cancelPick : Html Msg
cancelPick =
    Html.button [ Attr.class "button button-quiet", Events.onClick RangePickCancelled ] [ Html.text "Cancel" ]


practiceStatus : Session -> Model -> Piece.Practice -> List (Html Msg)
practiceStatus session model practice =
    let
        pending =
            Engine.pendingMidis practice.engine |> List.map Note.name |> String.join " "

        wrong =
            model.wrongMidi |> Maybe.map (\midi -> " · ✗ wrong: " ++ Note.name midi) |> Maybe.withDefault ""
    in
    [ Html.span [ Attr.class "practice-pending" ] [ Html.text ("Play: " ++ pending) ]
    , Html.span [ Attr.class "practice-wrong" ] [ Html.text wrong ]
    , Html.span [ Attr.class "practice-stats" ]
        [ Html.text (Format.percentOrDash (Engine.accuracy practice.engine) ++ " · " ++ Format.duration (Time.posixToMillis session.now - Time.posixToMillis practice.startedAt) ++ " · " ++ rangeLabel session model) ]
    ]


rangeLabel : Session -> Model -> String
rangeLabel session model =
    case Piece.activeRange session model of
        Just ( first, last ) ->
            Section.rangeName first last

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
                , Attr.attribute "suggestion-starts" (suggestionStartsAttribute model.suggestions)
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


{-| Where each suggested section begins, as its first measure's number and its letter, such as "9=B,17=A′".
-}
suggestionStartsAttribute : SuggestionList -> String
suggestionStartsAttribute suggestions =
    case suggestions of
        Listed listed ->
            List.map (\suggested -> String.fromInt suggested.startMeasure ++ "=" ++ suggested.label) listed |> String.join ","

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


cursorState : Model -> String
cursorState model =
    case ( model.activity, model.wrongMidi ) of
        ( Practicing _, Just _ ) ->
            "wrong"

        ( Practicing _, Nothing ) ->
            "waiting"

        ( Listening, _ ) ->
            "playing"

        ( Playing _, _ ) ->
            "playing"

        _ ->
            "idle"


{-| The marks on the note heads: those under the cursor, and in Play mode those of the steps the cursor has passed.
-}
encodeMarks : Model -> Encode.Value
encodeMarks model =
    case model.activity of
        Playing run ->
            Encode.object
                (stepMarksFields (PiecePlay.marks run)
                    ++ [ ( "earlier", Encode.list encodeEarlierMarks (PiecePlay.earlierMarks run) ) ]
                )

        _ ->
            Encode.object
                (stepMarksFields { correct = model.correctMidis, wrong = model.wrongMidi |> Maybe.map List.singleton |> Maybe.withDefault [], missed = [] }
                    ++ [ ( "earlier", Encode.list identity [] ) ]
                )


stepMarksFields : PlayEngine.Marks -> List ( String, Encode.Value )
stepMarksFields marks =
    [ ( "correct", Encode.list Encode.int marks.correct )
    , ( "wrong", Encode.list Encode.int marks.wrong )
    , ( "missed", Encode.list Encode.int marks.missed )
    ]


encodeEarlierMarks : PiecePlay.EarlierMarks -> Encode.Value
encodeEarlierMarks earlier =
    Encode.object (( "index", Encode.int earlier.index ) :: stepMarksFields earlier.marks)


scoreInfoDecoder : Decode.Decoder Piece.ScoreInfo
scoreInfoDecoder =
    Decode.field "detail"
        (Decode.map4 Piece.ScoreInfo
            (Decode.field "steps" Step.listDecoder)
            (Decode.field "measures" Measure.listDecoder)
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
                , summaryNote model
                , Html.div [ Attr.class "button-row" ]
                    [ Html.button [ Attr.class "button button-accent", Events.onClick PracticePressed ] [ Html.text "Practice again" ]
                    , Html.button [ Attr.class "button", Events.onClick SummaryDismissed ] [ Html.text "Done" ]
                    ]
                ]

        PlaySummary summary durationMs ->
            playSummary model summary durationMs

        _ ->
            Html.text ""


playSummary : Model -> PlayEngine.Summary -> Int -> Html Msg
playSummary model summary durationMs =
    Html.div [ Attr.class "summary", Attr.attribute "role" "dialog", Attr.attribute "aria-label" "Play summary" ]
        [ Html.h2 [] [ Html.text "Section played" ]
        , Html.dl []
            [ Html.dt [] [ Html.text "Notes" ]
            , Html.dd [ Attr.class "summary-accuracy summary-notes" ] [ Html.text (Format.percent summary.notes) ]
            , Html.dt [] [ Html.text "Timing" ]
            , Html.dd [ Attr.class "summary-timing" ] [ Html.text (Format.percentOrDash summary.timing) ]
            , Html.dt [] [ Html.text "Flow" ]
            , Html.dd [ Attr.class "summary-flow" ] [ Html.text (Format.percent summary.flow) ]
            , Html.dt [] [ Html.text "Wrong notes" ]
            , Html.dd [] [ Html.text (String.fromInt summary.wrongCount) ]
            , Html.dt [] [ Html.text "Time" ]
            , Html.dd [] [ Html.text (Format.duration durationMs) ]
            , Html.dt [] [ Html.text "Hands" ]
            , Html.dd [] [ Html.text (Hand.handsLabel summary.hands) ]
            , Html.dt [] [ Html.text "Tempo" ]
            , Html.dd [] [ Html.text (String.fromInt model.tempoPercent ++ "%") ]
            ]
        , summaryNote model
        , Html.div [ Attr.class "button-row" ]
            [ Html.button [ Attr.class "button button-accent", Events.onClick PlayModePressed ] [ Html.text "Play again" ]
            , Html.button [ Attr.class "button", Events.onClick SummaryDismissed ] [ Html.text "Done" ]
            ]
        ]


summaryNote : Model -> Html Msg
summaryNote model =
    Html.p [ Attr.class "summary-note" ]
        [ Html.text
            (if model.origin == Generated then
                "Practicing from the score is not recorded."

             else if Piece.activeSectionId model == Nothing then
                "Save this range as a section to track progress on it."

             else
                "Recorded in this section's progress."
            )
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


{-| Whether every note of the loaded score belongs to the same hand.
-}
isOneHanded : ScoreState -> Bool
isOneHanded score =
    case score of
        Loaded info ->
            case List.concatMap .notes info.steps of
                first :: rest ->
                    List.all (\note -> note.hand == first.hand) rest

                [] ->
                    False

        _ ->
            False


loadedMeasures : ScoreState -> List Measure.Measure
loadedMeasures score =
    case score of
        Loaded info ->
            info.measures

        _ ->
            []


onIntInput : (Int -> Msg) -> Html.Attribute Msg
onIntInput toMsg =
    Events.onInput (String.toInt >> Maybe.map toMsg >> Maybe.withDefault (ZoomChanged 100))
