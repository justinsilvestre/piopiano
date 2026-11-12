module Page.SightReadingPattern exposing (view)

{-| The card of one pattern, opened from its chip: what the pattern is, how the user's recent exercises with it went, and a button to practice it.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.SightReading exposing (Msg(..))
import Page.SightReadingSummary as Summary
import Session exposing (Session)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.Pattern exposing (Pattern)
import SightReading.Request exposing (Request(..))
import SightReading.Standing as Standing
import Time
import Ui.Format as Format


recentOutcomeCount : Int
recentOutcomeCount =
    5


view : Session -> ( Pattern, Summary.Chip ) -> Html Msg
view session ( pattern, chip ) =
    let
        outcomes =
            Standing.recentOutcomes pattern.id recentOutcomeCount session.data.exercises session.data.exerciseAttempts
    in
    Html.div [ Attr.class "pattern-detail" ]
        [ Html.h4 [ Attr.class "pattern-detail-name" ] [ Html.text pattern.name ]
        , Html.p [] [ Html.text pattern.explanation ]
        , if chip == Summary.NotAvailableYet then
            Html.p [ Attr.class "pattern-detail-note" ] [ Html.text "Too few excerpts of the pieces available for sight-reading contain this pattern for it to be introduced yet." ]

          else
            Html.text ""
        , Html.div [ Attr.class "pattern-detail-outcomes" ]
            [ outcomeDots session.zone outcomes
            , Html.p [ Attr.class "pattern-detail-note" ] [ Html.text (Summary.outcomesSentence (List.map .share outcomes)) ]
            ]
        , Html.button [ Attr.type_ "button", Attr.class "button button-primary", Events.onClick (BeginPressed (PatternPractice pattern.id)) ] [ Html.text "Practice this pattern" ]
        ]


outcomeDots : Time.Zone -> List { attempt : ExerciseAttempt, share : Float } -> Html Msg
outcomeDots zone outcomes =
    if List.isEmpty outcomes then
        Html.text ""

    else
        Html.div [ Attr.class "outcome-dots", Attr.attribute "role" "group", Attr.attribute "aria-label" "Recent exercises, most recent first" ]
            (List.map (outcomeDot zone) outcomes)


outcomeDot : Time.Zone -> { attempt : ExerciseAttempt, share : Float } -> Html Msg
outcomeDot zone { attempt, share } =
    Html.button
        [ Attr.type_ "button"
        , Attr.class ("outcome-dot " ++ shareClass share)
        , Attr.attribute "aria-label" ("Exercise on " ++ Format.date zone attempt.startedAt ++ ": " ++ Format.percent share ++ " of the pattern's notes right")
        , Events.onClick (BeginPressed (ViewAttempt attempt.id))
        ]
        [ Html.text (Format.percent share) ]


shareClass : Float -> String
shareClass share =
    if share >= 0.9 then
        "share-good"

    else if share >= 0.7 then
        "share-fair"

    else
        "share-poor"
