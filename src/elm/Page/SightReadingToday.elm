module Page.SightReadingToday exposing (view)

{-| The card for today's set on the sight-reading home: how far the set is and the button to go on, or the day's scores once it is done.
-}

import Calendar
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.SightReading exposing (Msg(..))
import Page.SightReadingSummary as Summary
import Progress.PracticeDays as PracticeDays
import Session exposing (Session)
import SightReading exposing (SightReading)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.Request exposing (Request(..))
import SightReading.Standing as Standing
import Ui.Format as Format


view : Session -> SightReading -> Html Msg
view session sightReading =
    let
        done =
            Standing.doneToday session.zone session.now session.data.exerciseAttempts
    in
    Html.section [ Attr.class "training-card today-card" ]
        (Html.div [ Attr.class "today-head" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Today" ]
            , streak session
            ]
            :: (if List.length done >= sightReading.dailyGoal then
                    setDone done

                else
                    setInProgress (List.length done) sightReading.dailyGoal
               )
            ++ [ preparingNote session ]
        )


streak : Session -> Html msg
streak session =
    let
        current =
            (PracticeDays.streak (Calendar.dayKey session.zone session.now) (Session.practiceDays session)).current
    in
    Html.span [ Attr.classList [ ( "streak-pill", True ), ( "streak-pill-none", current == 0 ) ] ]
        [ Html.span [ Attr.class "icon icon-flame", Attr.attribute "aria-hidden" "true" ] []
        , Html.text
            (if current == 0 then
                "No streak yet"

             else
                String.fromInt current ++ "-day streak"
            )
        ]


setInProgress : Int -> Int -> List (Html Msg)
setInProgress doneCount goal =
    [ Html.p [ Attr.class "today-count" ]
        [ Html.strong [] [ Html.text (String.fromInt doneCount ++ " of " ++ String.fromInt goal) ]
        , Html.text " today"
        ]
    , pips doneCount goal
    , beginButton "button button-primary today-action" DailySet (startLabel doneCount)
    ]


{-| One segment of a bar for each exercise of the daily goal, filled for those done today.
-}
pips : Int -> Int -> Html msg
pips doneCount goal =
    Html.div [ Attr.class "today-pips", Attr.attribute "aria-hidden" "true" ]
        (List.map (\index -> Html.span [ Attr.classList [ ( "today-pip", True ), ( "today-pip-done", index < doneCount ) ] ] []) (List.range 0 (goal - 1)))


startLabel : Int -> String
startLabel doneCount =
    if doneCount == 0 then
        "Start"

    else
        "Continue"


setDone : List ExerciseAttempt -> List (Html Msg)
setDone done =
    [ Html.p [ Attr.class "today-done" ]
        [ Html.span [ Attr.class "today-done-check", Attr.attribute "aria-hidden" "true" ] []
        , Html.text "Done for today."
        ]
    , Summary.meanScores done |> Maybe.map scores |> Maybe.withDefault (Html.text "")
    , beginButton "button today-action" ExtraExercise "Extra exercise"
    ]


scores : Summary.Scores -> Html msg
scores { notes, timing, flow } =
    Html.dl [ Attr.class "today-scores" ]
        [ score "Notes" (Format.percent notes)
        , score "Timing" (Format.percentOrDash timing)
        , score "Flow" (Format.percent flow)
        ]


score : String -> String -> Html msg
score label value =
    Html.div [ Attr.class "today-score" ]
        [ Html.dt [] [ Html.text label ]
        , Html.dd [] [ Html.text value ]
        ]


beginButton : String -> Request -> String -> Html Msg
beginButton classes request label =
    Html.button [ Attr.type_ "button", Attr.class classes, Events.onClick (BeginPressed request) ] [ Html.text label ]


preparingNote : Session -> Html msg
preparingNote session =
    case Session.piecesWaitingForAnalysis session of
        0 ->
            if Session.isPreparingExercises session then
                Html.p [ Attr.class "preparing-note", Attr.attribute "role" "status" ] [ Html.text "Preparing exercises…" ]

            else
                Html.text ""

        waiting ->
            Html.p [ Attr.class "preparing-note", Attr.attribute "role" "status" ] [ Html.text (Summary.preparingSentence waiting ++ " More exercises will become available as this finishes.") ]
