module Page.ExerciseView exposing (inputCheckText, keyText, view)

{-| The exercise screen: a one-line header, the phase's controls, the excerpt's notation, and the result.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Json.Encode as Encode
import Page.Exercise exposing (Model, Msg(..), Verdict)
import Page.ExerciseRun as ExerciseRun exposing (Phase(..), Run)
import Page.PiecePlay as PiecePlay
import Page.SightReadingSummary as Summary
import Play.Engine as Engine
import Score.Key as Key
import Score.KeyFinding as KeyFinding
import Score.KeySignature exposing (Mode(..))
import Score.Step as Step exposing (Step)
import Session exposing (Session)
import SightReading.ExerciseAttempt as Attempt exposing (PatternResult)
import SightReading.Level as Level
import SightReading.Pattern as Pattern
import SightReading.Select exposing (Role(..))
import Time
import Ui.Format as Format
import Ui.Note as Note


{-| Notation is drawn larger than in the score view, since an excerpt is short.
-}
zoomPercent : Int
zoomPercent =
    130


view : Session -> Model -> Html Msg
view session model =
    Html.main_ [ Attr.class "page page-exercise" ]
        (case ( model.run, model.verdict, model.placedAt ) of
            ( _, _, Just level ) ->
                [ placedView level ]

            ( _, Just verdict, Nothing ) ->
                [ verdictView session verdict ]

            ( Just run, Nothing, Nothing ) ->
                header model run
                    :: noticeLine model.notice
                    :: phaseControls session model run
                    :: notation run
                    :: results session run

            ( Nothing, Nothing, Nothing ) ->
                [ noticeLine model.notice
                , emptyMessage session
                , Html.button [ Attr.class "button", Events.onClick DonePressed ] [ Html.text "Back to sight-reading" ]
                ]
        )


emptyMessage : Session -> Html Msg
emptyMessage session =
    case Session.piecesWaitingForAnalysis session of
        0 ->
            Html.p [ Attr.class "empty-state" ] [ Html.text "No exercise fits your level and pieces right now. Add more pieces, or choose another level." ]

        waiting ->
            Html.div [ Attr.class "empty-state", Attr.attribute "role" "status" ]
                [ Html.p [] [ Html.text (Summary.preparingSentence waiting ++ " Try again in a moment.") ]
                , Html.button [ Attr.class "button button-primary", Events.onClick RetryPressed ] [ Html.text "Try again" ]
                ]


noticeLine : Maybe String -> Html Msg
noticeLine notice =
    case notice of
        Just text ->
            Html.p [ Attr.class "exercise-notice", Attr.attribute "role" "status" ] [ Html.text text ]

        Nothing ->
            Html.text ""



-- HEADER


header : Model -> Run -> Html Msg
header model run =
    Html.header [ Attr.class "exercise-header", Attr.attribute "data-sticky-header" "" ]
        [ Html.p [ Attr.class "exercise-header-text" ] [ Html.text (String.join " · " (headerParts model run)) ]
        , if isUnderWay run.phase then
            Html.button [ Attr.class "button button-quiet", Events.onClick StopPressed ] [ Html.text "Stop" ]

          else
            Html.text ""
        ]


headerParts : Model -> Run -> List String
headerParts model run =
    let
        written =
            List.filterMap identity
                [ keyText run.steps
                , List.head run.steps |> Maybe.map (\first -> String.fromInt first.timeSignature.beats ++ "/" ++ String.fromInt first.timeSignature.beatType)
                ]
    in
    (String.fromInt model.position ++ " of " ++ String.fromInt model.total)
        :: roleText run
        :: written
        ++ [ "♩ = " ++ String.fromInt run.exercise.tempoBpm ]


{-| The key an excerpt is written in: its opening key signature, read in the mode the score states, or else in the mode of the key found from its notes.
A key signature stands for a major key and its relative minor, so naming it by the signature alone would call a D minor excerpt F major.
-}
keyText : List Step -> Maybe String
keyText steps =
    List.head steps
        |> Maybe.map (\first -> Key.name (Key.fromSignature (modeOf first steps) first.keySignature.fifths))


modeOf : Step -> List Step -> Mode
modeOf first steps =
    case first.keySignature.mode of
        Just written ->
            written

        Nothing ->
            KeyFinding.ofSteps steps |> Maybe.map .mode |> Maybe.withDefault Major


roleText : Run -> String
roleText run =
    let
        pattern =
            ExerciseRun.focusPatternId run |> Maybe.andThen Pattern.byId |> Maybe.map (\found -> ": " ++ found.name) |> Maybe.withDefault ""
    in
    case run.role of
        Just WarmUp ->
            "Warm-up"

        Just (Focus _) ->
            "Focus" ++ pattern

        Just Mixed ->
            "Mixed"

        Just (Stretch _) ->
            "Stretch" ++ pattern

        Just Check ->
            if run.kind == Attempt.Placement then
                "Placement"

            else
                "Level check"

        Nothing ->
            "Again"


isUnderWay : Phase -> Bool
isUnderWay phase =
    case phase of
        Finished _ ->
            False

        Reviewing _ ->
            False

        _ ->
            True



-- PHASES


phaseControls : Session -> Model -> Run -> Html Msg
phaseControls session model run =
    case run.phase of
        Building ->
            Html.p [ Attr.class "loading" ] [ Html.text "Preparing the exercise…" ]

        Rendering ->
            Html.p [ Attr.class "loading" ] [ Html.text "Preparing the exercise…" ]

        Introducing patternId ->
            case Pattern.byId patternId of
                Just pattern ->
                    Html.div [ Attr.class "pattern-card exercise-introduction" ]
                        [ Html.h2 [] [ Html.text ("New: " ++ pattern.name) ]
                        , Html.p [] [ Html.text pattern.explanation ]
                        , Html.button [ Attr.class "button button-primary", Events.onClick IntroductionDone ] [ Html.text "Go on" ]
                        ]

                Nothing ->
                    Html.button [ Attr.class "button button-primary", Events.onClick IntroductionDone ] [ Html.text "Go on" ]

        Looking startedAt heard ->
            countdown session model startedAt heard

        Playing play _ ->
            Html.p [ Attr.class "exercise-status", Attr.attribute "aria-live" "polite" ]
                [ Html.text
                    (if PiecePlay.countingIn play then
                        "Count-in…"

                     else
                        "Playing"
                    )
                ]

        _ ->
            Html.text ""


countdown : Session -> Model -> Time.Posix -> Maybe Int -> Html Msg
countdown session model startedAt heard =
    let
        total =
            (Level.bounds (Maybe.withDefault Level.first (Maybe.map .level session.data.sightReading))).lookTimeSeconds

        isOff =
            model.countdownOff && Page.Exercise.isCountdownOptional session

        left =
            clamp 0 total (ExerciseRun.lookSecondsLeft session startedAt)
    in
    Html.div [ Attr.class "exercise-countdown" ]
        [ if isOff then
            Html.span [ Attr.class "exercise-countdown-text" ] [ Html.text "Look it over, then start when ready" ]

          else
            Html.span [ Attr.class "exercise-countdown-text", Attr.attribute "role" "timer" ] [ Html.text (String.fromInt left ++ " s to look it over") ]
        , if isOff then
            Html.text ""

          else
            Html.span [ Attr.class "exercise-countdown-bar", Attr.attribute "aria-hidden" "true" ]
                [ Html.span [ Attr.style "width" (String.fromFloat (100 * toFloat left / toFloat (max 1 total)) ++ "%") ] [] ]
        , Html.button [ Attr.class "button button-primary", Events.onClick StartPressed ] [ Html.text "Start" ]
        , if Page.Exercise.isCountdownOptional session then
            Html.label [ Attr.class "exercise-countdown-toggle" ]
                [ Html.input [ Attr.type_ "checkbox", Attr.checked (not model.countdownOff), Events.onClick CountdownToggled ] []
                , Html.text "Countdown"
                ]

          else
            Html.text ""
        , inputCheck heard
        ]


{-| Lets the user confirm that their instrument is heard before playing.
The invitation, the longest text, always takes up its space unseen, so that the shown text can change without moving anything.
-}
inputCheck : Maybe Int -> Html Msg
inputCheck heard =
    Html.span [ Attr.class "exercise-input-check", Attr.attribute "role" "status" ]
        [ Html.span [ Attr.class "exercise-input-check-space", Attr.attribute "aria-hidden" "true" ] [ Html.text invitation ]
        , Html.span
            [ Attr.classList [ ( "exercise-input-check-heard", heard /= Nothing ) ] ]
            [ Html.text (inputCheckText heard) ]
        ]


inputCheckText : Maybe Int -> String
inputCheckText heard =
    case heard of
        Just midi ->
            "✓ Heard " ++ Note.name midi

        Nothing ->
            invitation


invitation : String
invitation =
    "Play any key to check your keyboard"



-- NOTATION


notation : Run -> Html Msg
notation run =
    if String.isEmpty run.exercise.musicXml then
        Html.text ""

    else
        Html.div [ Attr.class "score-area exercise-score" ]
            [ Html.node "score-sheet"
                [ Attr.property "xml" (Encode.string run.exercise.musicXml)
                , Attr.attribute "zoom" (String.fromInt zoomPercent)
                , Attr.attribute "cursor-index" (String.fromInt (cursorOf run.phase))
                , Attr.attribute "cursor-state" (cursorState run.phase)
                , Attr.attribute "highlight-measures" (highlighted run)
                , Attr.property "marks" (encodeMarks run.phase)
                , Events.on "score-loaded" (Decode.map ScoreLoaded (Decode.at [ "detail", "steps" ] Step.listDecoder))
                , Events.on "score-error" (Decode.succeed ScoreFailed)
                ]
                []
            ]


{-| The step the cursor is at. Once the run is finished it stays on the last step reached,
where the marks of that step belong.
-}
cursorOf : Phase -> Int
cursorOf phase =
    case phase of
        Playing _ cursor ->
            cursor

        Finished done ->
            PiecePlay.cursorIndex done.play |> Maybe.withDefault 0

        _ ->
            0


cursorState : Phase -> String
cursorState phase =
    case phase of
        Playing _ _ ->
            "playing"

        _ ->
            "idle"


{-| The measures holding the focus pattern, highlighted while the user looks over a pattern they have not met.
-}
highlighted : Run -> String
highlighted run =
    case ( run.phase, run.role ) of
        ( Looking _ _, Just (Stretch patternId) ) ->
            Pattern.covers patternId run.steps
                |> List.filterMap (\ref -> List.filter (\step -> step.index == ref.stepIndex) run.steps |> List.head |> Maybe.map .measureNumber)
                |> List.map String.fromInt
                |> String.join ","

        _ ->
            ""


encodeMarks : Phase -> Encode.Value
encodeMarks phase =
    case phase of
        Playing play _ ->
            marksOf play

        Finished done ->
            marksOf done.play

        _ ->
            encodeStepMarks { correct = [], wrong = [], missed = [] } []


marksOf : PiecePlay.Run -> Encode.Value
marksOf play =
    encodeStepMarks (PiecePlay.marks play) (PiecePlay.earlierMarks play)


encodeStepMarks : Engine.Marks -> List PiecePlay.EarlierMarks -> Encode.Value
encodeStepMarks current earlier =
    Encode.object
        (stepMarksFields current
            ++ [ ( "earlier", Encode.list (\each -> Encode.object (( "index", Encode.int each.index ) :: stepMarksFields each.marks)) earlier ) ]
        )


stepMarksFields : Engine.Marks -> List ( String, Encode.Value )
stepMarksFields marks =
    [ ( "correct", Encode.list Encode.int marks.correct )
    , ( "wrong", Encode.list Encode.int marks.wrong )
    , ( "missed", Encode.list Encode.int marks.missed )
    ]



-- RESULT


results : Session -> Run -> List (Html Msg)
results session run =
    case run.phase of
        Finished done ->
            [ resultView session run done.summary done.patternResults
            , resultButtons run
            ]

        Reviewing attempt ->
            [ resultView session run attempt attempt.patternResults
            , Html.div [ Attr.class "button-row" ]
                [ againButton run
                , openPieceButton run
                , Html.button [ Attr.class "button", Events.onClick DonePressed ] [ Html.text "Done" ]
                ]
            ]

        _ ->
            []


resultView : Session -> Run -> { a | notes : Float, timing : Maybe Float, flow : Float } -> List PatternResult -> Html Msg
resultView session run scores patternResults =
    Html.section [ Attr.class "exercise-result", Attr.attribute "aria-label" "Result" ]
        [ Html.dl [ Attr.class "exercise-scores" ]
            [ score "Notes" "exercise-score-notes" (Just scores.notes)
            , score "Timing" "exercise-score-timing" scores.timing
            , score "Flow" "exercise-score-flow" (Just scores.flow)
            ]
        , Html.ul [ Attr.class "exercise-patterns" ] (List.map patternOutcome patternResults)
        , Html.p [ Attr.class "exercise-source" ] [ Html.text (sourceLine session run) ]
        ]


score : String -> String -> Maybe Float -> Html Msg
score label class share =
    Html.div [ Attr.class "exercise-score" ]
        [ Html.dt [] [ Html.text label ]
        , Html.dd [ Attr.class class ] [ Html.text (Format.percentOrDash share) ]
        ]


patternOutcome : PatternResult -> Html Msg
patternOutcome result =
    let
        name =
            Pattern.byId result.patternId |> Maybe.map .name |> Maybe.withDefault result.patternId
    in
    Html.li [] [ Html.text (name ++ ": " ++ String.fromInt result.correct ++ " of " ++ String.fromInt result.total) ]


sourceLine : Session -> Run -> String
sourceLine session run =
    let
        source =
            Summary.sourceText (Session.pieces session) run.exercise
    in
    case run.exercise.adaptations of
        [] ->
            source

        adaptations ->
            source ++ " (" ++ String.join ", " (List.map (Summary.adaptationText run.exercise.patternIds) adaptations) ++ ")"


resultButtons : Run -> Html Msg
resultButtons run =
    Html.div [ Attr.class "button-row" ]
        (Html.button [ Attr.class "button button-primary", Events.onClick NextPressed ] [ Html.text "Next" ]
            :: (if run.kind == Attempt.LevelCheck || run.kind == Attempt.Placement then
                    []

                else
                    [ againButton run
                    , Html.button [ Attr.class "button", Attr.disabled True, Attr.title "Coming soon" ] [ Html.text "Practice slowly" ]
                    , openPieceButton run
                    ]
               )
        )


againButton : Run -> Html Msg
againButton run =
    if List.isEmpty run.steps then
        Html.text ""

    else
        Html.button [ Attr.class "button", Events.onClick AgainPressed ] [ Html.text "Again" ]


openPieceButton : Run -> Html Msg
openPieceButton run =
    Html.button [ Attr.class "button", Events.onClick (OpenPiecePressed run.exercise.pieceId) ] [ Html.text "Open piece" ]



-- VERDICT


verdictView : Session -> Verdict -> Html Msg
verdictView session verdict =
    Html.section [ Attr.class "exercise-verdict" ]
        [ Html.h1 []
            [ Html.text
                (if verdict.passed then
                    "Level check passed"

                 else
                    "Level check not passed yet"
                )
            ]
        , Html.p []
            [ Html.text
                (if verdict.passed then
                    "You are now at " ++ Level.name (Maybe.withDefault Level.first (Maybe.map .level session.data.sightReading)) ++ "."

                 else
                    "You need 85% of the notes right and 85% in time on average. Keep reading at this level and try again."
                )
            ]
        , if List.isEmpty verdict.fellShort then
            Html.text ""

          else
            Html.div []
                [ Html.h2 [] [ Html.text "Patterns to work on" ]
                , Html.ul [] (List.map (\patternId -> Html.li [] [ Html.text (Pattern.byId patternId |> Maybe.map .name |> Maybe.withDefault patternId) ]) verdict.fellShort)
                ]
        , Html.button [ Attr.class "button button-primary", Events.onClick DonePressed ] [ Html.text "Done" ]
        ]


placedView : Int -> Html Msg
placedView level =
    Html.section [ Attr.class "exercise-verdict" ]
        [ Html.h1 [] [ Html.text ("You start at " ++ startingLevelName level) ]
        , Html.p [] [ Html.text (Level.description level) ]
        , Html.p [] [ Html.text "You can change your level at any time from the options." ]
        , Html.button [ Attr.class "button button-primary", Events.onClick DonePressed ] [ Html.text "Done" ]
        ]


startingLevelName : Int -> String
startingLevelName level =
    if level == Level.first then
        "the Initial level"

    else
        Level.name level
