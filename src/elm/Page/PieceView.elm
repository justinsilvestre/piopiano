module Page.PieceView exposing (view)

{-| The score view: the header, the section bar, the notation with what a run shows on it, and the controls docked below.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Json.Encode as Encode
import Library.Section as Section
import Page.Piece as Piece exposing (Activity(..), Model, Msg(..), RangePick(..), ScoreState(..), SuggestionList(..))
import Page.PieceDock as PieceDock
import Page.PieceHeader as PieceHeader
import Page.PieceHints as PieceHints
import Page.PiecePlay as PiecePlay
import Page.PieceSectionOffer as PieceSectionOffer
import Page.PieceSections as PieceSections
import Page.PieceSummary as PieceSummary
import Play.Engine as PlayEngine
import Practice.Engine as Engine
import Score.Measure as Measure
import Score.Step as Step
import Session exposing (Session)
import Time
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge
import Ui.Keyboard as Keyboard
import Ui.Note as Note


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    Html.main_ [ Attr.class "page page-piece" ]
        [ PieceHeader.view session badge model
        , Html.div [ Attr.class "piece-bar", Attr.attribute "data-sticky-header" "" ]
            [ PieceSections.bar session model
            , runStatus session model
            ]
        , Html.div [ Attr.class "score-area" ]
            [ scoreSheet session model
            , PieceSectionOffer.view session (currentName session model) model
            , PieceHints.view session model
            , PieceSummary.view session model
            ]
        , keyboardPanel session model
        , PieceDock.view model
        ]


currentName : Session -> Model -> String
currentName session model =
    case model.temporaryRange of
        Just ( start, end ) ->
            Section.rangeName start end

        Nothing ->
            Piece.selectedSection session model |> Maybe.map .name |> Maybe.withDefault "Whole piece"



-- STATUS


{-| A line under the section bar, shown only when there is something to say: what to tap next while picking measures, the notes awaited while learning, or the count-in.
-}
runStatus : Session -> Model -> Html Msg
runStatus session model =
    case statusContent session model of
        [] ->
            Html.text ""

        content ->
            Html.div [ Attr.class "status-strip", Attr.attribute "aria-live" "polite" ] content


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

        ( _, _, Learning practice ) ->
            practiceStatus session model practice

        ( _, _, Performing run ) ->
            if PiecePlay.countingIn run then
                [ Html.span [ Attr.class "play-count-in" ] [ Html.text "Count-in…" ] ]

            else
                []

        _ ->
            []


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
        [ Html.text (Format.percentOrDash (Engine.accuracy practice.engine) ++ " · " ++ Format.duration (Time.posixToMillis session.now - Time.posixToMillis practice.startedAt)) ]
    ]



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
                , Attr.attribute "tapped-measure" (model.sectionOffer |> Maybe.map (.measure >> String.fromInt) |> Maybe.withDefault "")
                , Attr.attribute "preview-start" (model.sectionOffer |> Maybe.map (.previewed >> Tuple.first >> String.fromInt) |> Maybe.withDefault "")
                , Attr.attribute "preview-end" (model.sectionOffer |> Maybe.map (.previewed >> Tuple.second >> String.fromInt) |> Maybe.withDefault "")
                , Attr.property "marks" (encodeMarks model)
                , Events.on "score-loaded" (Decode.map ScoreLoaded scoreInfoDecoder)
                , Events.on "score-error" (Decode.map ScoreFailed (Decode.at [ "detail", "message" ] Decode.string))
                , Events.on "measure-selected" (Decode.map2 MeasureTapped (Decode.at [ "detail", "measureNumber" ] Decode.int) (Decode.maybe (Decode.at [ "detail", "box" ] measureBoxDecoder)))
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


measureBoxDecoder : Decode.Decoder Piece.MeasureBox
measureBoxDecoder =
    Decode.map4 Piece.MeasureBox
        (Decode.field "left" Decode.float)
        (Decode.field "top" Decode.float)
        (Decode.field "width" Decode.float)
        (Decode.field "height" Decode.float)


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
        ( Learning _, Just _ ) ->
            "wrong"

        ( Learning _, Nothing ) ->
            "waiting"

        ( Listening, _ ) ->
            "playing"

        ( Performing _, _ ) ->
            "playing"

        _ ->
            "idle"


{-| The marks on the note heads: those under the cursor, and in Perform mode those of the steps the cursor has passed.
-}
encodeMarks : Model -> Encode.Value
encodeMarks model =
    case model.activity of
        Performing run ->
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



-- KEYBOARD


keyboardPanel : Session -> Model -> Html Msg
keyboardPanel session model =
    if model.keyboardShown then
        Keyboard.view { onNoteOn = ScreenKeyPressed, onNoteOff = ScreenKeyReleased, lowest = 36, highest = 96, highlighted = session.heldKeys }

    else
        Html.text ""
