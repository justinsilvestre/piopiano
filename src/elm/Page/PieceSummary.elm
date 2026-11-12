module Page.PieceSummary exposing (view)

{-| The summary after a Learn or Perform run, leading with the run's score and medal progress.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section exposing (Section)
import Library.SectionOutline as SectionOutline
import Page.Piece as Piece exposing (Activity(..), LastRun, Model, Msg(..), Origin(..))
import Play.Engine as PlayEngine
import Practice.Engine as Engine
import Progress.Attempt as Attempt
import Progress.Score as Score exposing (Medal(..), Score)
import Score.Hand as Hand
import Session exposing (Session)
import Ui.Format as Format
import Ui.Medal as Medal


view : Session -> Model -> Html Msg
view session model =
    case ( model.activity, model.lastRun ) of
        ( LearnSummary summary durationMs, Just lastRun ) ->
            card session model lastRun (learnBreakdown summary durationMs)

        ( PerformSummary summary durationMs, Just lastRun ) ->
            card session model lastRun (performBreakdown model summary durationMs)

        _ ->
            Html.text ""


card : Session -> Model -> LastRun -> String -> Html Msg
card session model lastRun breakdown =
    let
        mode =
            lastRun.attempt.mode

        score =
            Score.ofAttempt lastRun.attempt

        next =
            if score.percent >= Score.goldThreshold && model.origin == FromLibrary then
                nextSection session model

            else
                Nothing
    in
    Html.div [ Attr.class "summary", Attr.attribute "role" "dialog", Attr.attribute "aria-label" (Attempt.modeLabel mode ++ " summary") ]
        [ Html.h2 [] [ Html.text (Attempt.modeLabel mode ++ " · " ++ rangeName session model) ]
        , Html.div [ Attr.class "summary-score" ]
            [ Medal.view mode (Just score)
            , Html.div []
                [ Html.p [ Attr.class "summary-progress" ] [ Html.text (progress lastRun score) ]
                , Html.p [ Attr.class "medal-target" ] [ Html.text (target score) ]
                ]
            ]
        , Html.p [ Attr.class "summary-breakdown" ] [ Html.text breakdown ]
        , Html.p [ Attr.class "summary-note" ] [ Html.text (note model) ]
        , Html.div [ Attr.class "button-row" ]
            (case next of
                Just section ->
                    [ Html.button [ Attr.class "button button-primary", Events.onClick (NextSectionPressed section.id) ] [ Html.text ("Next: " ++ section.name ++ " ›") ]
                    , Html.button [ Attr.class "button", Events.onClick AgainPressed ] [ Html.text "Go again" ]
                    , Html.button [ Attr.class "button button-quiet", Events.onClick SummaryDismissed ] [ Html.text "Back to score" ]
                    ]

                Nothing ->
                    [ Html.button [ Attr.class "button button-primary", Events.onClick AgainPressed ] [ Html.text "Go again" ]
                    , Html.button [ Attr.class "button button-quiet", Events.onClick SummaryDismissed ] [ Html.text "Back to score" ]
                    ]
            )
        ]


{-| Whether the run beat the best score with the same hands, and the medal it reached, such as "New best · Silver".
-}
progress : LastRun -> Score -> String
progress lastRun score =
    let
        medal =
            Score.medal score |> Maybe.map Score.medalLabel
    in
    case ( isBetter score lastRun.previousBest, medal ) of
        ( True, Just name ) ->
            let
                previousMedal =
                    lastRun.previousBest |> Maybe.andThen Score.medal |> Maybe.map Score.medalLabel
            in
            if previousMedal /= medal then
                "New medal · " ++ name

            else
                "New best · " ++ name

        ( True, Nothing ) ->
            "New best"

        ( False, Just name ) ->
            name

        ( False, Nothing ) ->
            "No medal yet"


isBetter : Score -> Maybe Score -> Bool
isBetter score previous =
    case previous of
        Just before ->
            score.percent > before.percent || (score.perfect && not before.perfect)

        Nothing ->
            True


target : Score -> String
target score =
    case Score.nextMedal (Just score) of
        Just ( Perfect, _ ) ->
            "Score 100% with no mistakes for Perfect"

        Just ( medal, percent ) ->
            "Score " ++ Score.percentLabel percent ++ " for " ++ Score.medalLabel medal

        Nothing ->
            "A perfect run"


learnBreakdown : Engine.Summary -> Int -> String
learnBreakdown summary durationMs =
    String.join " · "
        [ "Notes " ++ Score.percentLabel summary.accuracy
        , "Wrong notes " ++ String.fromInt summary.wrongCount
        , Format.duration durationMs
        , Hand.handsLabel summary.hands
        ]


performBreakdown : Model -> PlayEngine.Summary -> Int -> String
performBreakdown model summary durationMs =
    String.join " · "
        [ "Notes " ++ Score.percentLabel summary.notes
        , "In time " ++ (summary.timing |> Maybe.map Score.percentLabel |> Maybe.withDefault "–")
        , "Wrong notes " ++ String.fromInt summary.wrongCount
        , Format.duration durationMs
        , Hand.handsLabel summary.hands
        , String.fromInt model.tempoPercent ++ "%"
        ]


note : Model -> String
note model =
    if model.origin == Generated then
        "A run to the end with the hands it asks for lets the app offer it from memory."

    else if Piece.activeSectionId model == Nothing then
        "Save this range as a section to track progress on it."

    else
        "Recorded in this section's progress."


rangeName : Session -> Model -> String
rangeName session model =
    case ( model.temporaryRange, Piece.selectedSection session model ) of
        ( Just ( start, end ), _ ) ->
            Section.rangeName start end

        ( Nothing, Just section ) ->
            section.name

        ( Nothing, Nothing ) ->
            "Whole piece"


nextSection : Session -> Model -> Maybe Section
nextSection session model =
    case ( Piece.activeSectionId model, Piece.outline session model ) of
        ( Just sectionId, Just outline ) ->
            SectionOutline.next sectionId outline

        _ ->
            Nothing
