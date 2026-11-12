module Page.PieceGradeLine exposing (label, sentence)

{-| A piece's grade on its own page: the grade, and the passage much harder than the rest if there is one.
-}

import Dict
import Score.Key as Key
import Score.Measure exposing (Measure)
import Session exposing (Session)
import SightReading.Pattern as Pattern
import SightReading.PieceGrade as PieceGrade exposing (HarderPassage)
import SightReading.PieceGradeTable exposing (Reason(..))


{-| The grade of the piece with the given id, such as "Grade 1", if it is known.
-}
label : Session -> String -> Maybe String
label session pieceId =
    Dict.get pieceId (Session.pieceGrades session) |> Maybe.map (.grade >> PieceGrade.label)


{-| The grade of the piece with the given id as a sentence, naming the passage much harder than the rest if there is one.
Measures are named by their printed numbers once the score's measures are known.
-}
sentence : Session -> List Measure -> String -> Maybe String
sentence session measures pieceId =
    Dict.get pieceId (Session.pieceGrades session)
        |> Maybe.map
            (\pieceGrade ->
                case pieceGrade.harderPassage of
                    Just harder ->
                        PieceGrade.label pieceGrade.grade ++ ", but " ++ passageText measures harder

                    Nothing ->
                        PieceGrade.label pieceGrade.grade ++ "."
            )


passageText : List Measure -> HarderPassage -> String
passageText measures harder =
    "measures "
        ++ String.fromInt (numberOf measures harder.firstMeasure)
        ++ "–"
        ++ String.fromInt (numberOf measures harder.lastMeasure)
        ++ " are harder, about "
        ++ PieceGrade.label harder.grade
        ++ reasons harder.reasons
        ++ "."


reasons : List Reason -> String
reasons given =
    case List.filterMap reasonText given of
        [] ->
            ""

        texts ->
            ", because of " ++ String.join ", " texts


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
