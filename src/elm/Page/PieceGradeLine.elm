module Page.PieceGradeLine exposing (view)

{-| A piece's grade on its own page: the grade, the passage much harder than the rest if there is one, and what the grade does and does not take into account.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Score.Measure exposing (Measure)
import Session exposing (Session)
import SightReading.Pattern as Pattern
import SightReading.PieceGrade as PieceGrade exposing (HarderPassage)


{-| Shows the grade of the piece with the given id, if it is known. Measures are named by their printed numbers once the score's measures are known.
-}
view : Session -> List Measure -> String -> Html msg
view session measures pieceId =
    case Dict.get pieceId (Session.pieceGrades session) of
        Just pieceGrade ->
            Html.div [ Attr.class "piece-grade" ]
                [ Html.p [] [ Html.text (PieceGrade.label pieceGrade.grade ++ "." ++ passageText measures pieceGrade.harderPassage) ]
                , Html.p [ Attr.class "piece-grade-note" ] [ Html.text note ]
                ]

        Nothing ->
            Html.text ""


passageText : List Measure -> Maybe HarderPassage -> String
passageText measures harderPassage =
    case harderPassage of
        Just passage ->
            " Measures "
                ++ String.fromInt (numberOf measures passage.firstMeasure)
                ++ "–"
                ++ String.fromInt (numberOf measures passage.lastMeasure)
                ++ " reach "
                ++ PieceGrade.label passage.grade
                ++ reasons passage.patternIds
                ++ "."

        Nothing ->
            ""


reasons : List String -> String
reasons patternIds =
    case List.filterMap Pattern.byId patternIds of
        [] ->
            ""

        patterns ->
            ": " ++ String.join ", " (List.map (.name >> String.toLower) patterns)


numberOf : List Measure -> Int -> Int
numberOf measures position =
    List.drop position measures |> List.head |> Maybe.map .number |> Maybe.withDefault (position + 1)


note : String
note =
    "The grade is worked out from the notation: its patterns, keys, time signatures, and chords, and how many notes it has at the written tempo. It does not take into account fingering, stretch, voicing, pedalling, or how fast the piece is really played."
