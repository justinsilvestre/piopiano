module Page.PieceGradeLine exposing (view)

{-| A piece's grade on its own page: the grade, the passage much harder than the rest if there is one, and what the grade does and does not take into account.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Score.Key as Key
import Score.Measure exposing (Measure)
import Session exposing (Session)
import SightReading.Pattern as Pattern
import SightReading.PieceGrade as PieceGrade exposing (HarderPassage)
import SightReading.PieceGradeTable exposing (Reason(..))


{-| Shows the grade of the piece with the given id, if it is known. Measures are named by their printed numbers once the score's measures are known.
-}
view : Session -> List Measure -> String -> Html msg
view session measures pieceId =
    case Dict.get pieceId (Session.pieceGrades session) of
        Just pieceGrade ->
            Html.div [ Attr.class "piece-fact piece-grade" ]
                [ Html.span [ Attr.class "piece-fact-value" ] [ Html.text (PieceGrade.label pieceGrade.grade) ]
                , Html.details [ Attr.class "piece-grade-about" ]
                    [ Html.summary [ Attr.attribute "aria-label" aboutLabel, Attr.title aboutLabel ]
                        [ Html.span [ Attr.attribute "aria-hidden" "true" ] [ Html.text "?" ] ]
                    , Html.p [ Attr.class "piece-grade-note" ] [ Html.text note ]
                    ]
                , passage measures pieceGrade.harderPassage
                ]

        Nothing ->
            Html.text ""


passage : List Measure -> Maybe HarderPassage -> Html msg
passage measures harderPassage =
    case harderPassage of
        Just harder ->
            Html.span [ Attr.class "piece-grade-passage" ] [ Html.text (passageText measures harder) ]

        Nothing ->
            Html.text ""


passageText : List Measure -> HarderPassage -> String
passageText measures harder =
    "Measures "
        ++ String.fromInt (numberOf measures harder.firstMeasure)
        ++ "–"
        ++ String.fromInt (numberOf measures harder.lastMeasure)
        ++ " reach "
        ++ PieceGrade.label harder.grade
        ++ reasons harder.reasons
        ++ "."


reasons : List Reason -> String
reasons given =
    case List.filterMap reasonText given of
        [] ->
            ""

        texts ->
            ": " ++ String.join ", " texts


reasonText : Reason -> Maybe String
reasonText reason =
    case reason of
        PatternReason id ->
            Pattern.byId id |> Maybe.map (.name >> String.toLower)

        FastNotes ->
            Just "fast notes"

        WideLeaps ->
            Just "wide leaps"

        LargeChords ->
            Just "large chords"

        InKey ( fifths, mode ) ->
            Just ("the key of " ++ Key.name (Key.fromSignature mode fifths))

        UnusualTimeSignature ->
            Just "an unusual time signature"

        IrregularTuplets ->
            Just "long runs against the beat"


numberOf : List Measure -> Int -> Int
numberOf measures position =
    List.drop position measures |> List.head |> Maybe.map .number |> Maybe.withDefault (position + 1)


aboutLabel : String
aboutLabel =
    "How the grade is worked out"


note : String
note =
    "The grade is worked out from the notation: its patterns, keys, time signatures, chords, leaps, and long runs against the beat, and how many notes it has at the written tempo. It does not take into account fingering, stretch, voicing, pedalling, or how fast the piece is really played."
